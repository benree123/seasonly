-- END-TO-END TEST OF THE BOOKING FLOW (everything is rolled back at the end)
do $test$
declare
  h uuid := gen_random_uuid();   -- test homeowner
  c uuid := gen_random_uuid();   -- test company owner
  v_company uuid;
  v_job uuid := gen_random_uuid();
  v_job2 uuid := gen_random_uuid();
  v_resp uuid;
  v_text text;
  v_count int;
  results text := '';
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data, created_at, updated_at)
  values
    (h, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-home@example.com', '', '{"full_name":"Test Home","role":"homeowner"}', now(), now()),
    (c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-co@example.com', '', '{"full_name":"Test Co","role":"company"}', now(), now());
  select role into v_text from public.profiles where id = c;
  results := results || '1. Sign-up trigger set company role: ' || v_text || E'\n';

  -- Company creates its profile (as the company user, under RLS)
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  insert into public.companies (owner_id, name, city, services, seasons, equipment, insured, crew_size, instant_book)
  values (c, 'Test Plow Co', 'Toronto', '{"Driveway plowing"}', '{winter}', '{"Plow truck"}', true, 2, true)
  returning id into v_company;
  results := results || '2. Company account created its profile: OK' || E'\n';

  -- Instant booking only uses verified companies, so a Seasonly reviewer verifies this one
  reset role;
  update public.companies set verification_status = 'verified' where id = v_company;
  -- Payments setup (added when cards became required): homeowner has a card, company can get paid
  insert into public.stripe_customers (user_id, customer_id, has_payment_method) values (h, 'cus_test', true);
  insert into public.payout_accounts (company_id, account_id, charges_enabled) values (v_company, 'acct_test', true);
  set local role authenticated;

  -- Homeowner tries to create a company (should be blocked)
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  begin
    insert into public.companies (owner_id, name, city) values (h, 'Fake Co', 'Toronto');
    results := results || '3. Homeowner creating a company: NOT BLOCKED (bad)' || E'\n';
  exception when others then
    results := results || '3. Homeowner creating a company: blocked (good)' || E'\n';
  end;

  -- Homeowner posts two jobs
  insert into public.job_requests (id, homeowner_id, season, service, location, timing, details, contact_name, contact_email, estimate_low, estimate_high)
  values
    (v_job, h, 'winter', 'Driveway plowing', 'Toronto, M5V', 'Today', 'Test driveway job one', 'Test Home', 'test-home@example.com', 60, 80),
    (v_job2, h, 'winter', 'Driveway plowing', 'Toronto, M4C', 'Today', 'Test driveway job two', 'Test Home', 'test-home@example.com', 60, 80);
  results := results || '4. Homeowner posted jobs: OK' || E'\n';

  -- Company: can see open jobs but NOT contact details
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.job_requests where id in (v_job, v_job2);
  results := results || '5. Company sees open jobs: ' || v_count || E'\n';
  begin
    execute 'select contact_email from public.job_requests limit 1';
    results := results || '6. Company reading contact email: ALLOWED (bad)' || E'\n';
  exception when insufficient_privilege then
    results := results || '6. Company reading contact email directly: blocked (good)' || E'\n';
  end;
  select count(*) into v_count from public.get_job_contact(v_job);
  results := results || '7. Contact via function before booking: ' || v_count || ' rows (should be 0)' || E'\n';

  -- Company sends a quote
  insert into public.job_responses (job_id, company_id, price, start_note, status)
  values (v_job, v_company, 70, 'Today by 5pm', 'pending') returning id into v_resp;
  results := results || '8. Company sent quote: OK' || E'\n';

  -- Homeowner accepts it
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.job_responses where job_id = v_job;
  results := results || '9. Homeowner sees quotes on their job: ' || v_count || E'\n';
  perform public.accept_response(v_resp);
  select status into v_text from public.job_requests where id = v_job;
  results := results || '10. After accepting, job status: ' || v_text || E'\n';

  -- Company can now see the contact, and still sees the booked job
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  select contact_email into v_text from public.get_job_contact(v_job);
  results := results || '11. Company gets contact after booking: ' || coalesce(v_text, 'NONE') || E'\n';
  select count(*) into v_count from public.job_requests where id = v_job;
  results := results || '12. Company still sees booked job: ' || v_count || E'\n';

  -- Instant booking on job 2
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  select public.instant_book(v_job2) into v_text;
  results := results || '13. Instant booking matched: ' || coalesce(v_text, 'nobody') || E'\n';
  select r.price::text into v_text from public.job_responses r join public.job_requests j on j.accepted_response_id = r.id where j.id = v_job2;
  results := results || '14. Instant-book price (estimate 60-80): $' || coalesce(v_text, '?') || E'\n';

  -- A guest can still submit
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  insert into public.job_requests (season, service, location, timing, details, contact_name, contact_email)
  values ('summer', 'Lawn mowing', 'Toronto', 'This week', 'Guest test request', 'Guest', 'guest@example.com');
  results := results || '15. Guest can still submit a request: OK' || E'\n';

  reset role;
  raise exception E'TEST RESULTS (all test data rolled back):\n%', results;
end
$test$;
