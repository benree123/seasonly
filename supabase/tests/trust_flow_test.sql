-- END-TO-END TEST: tracking, photo proof, reviews, disputes, verification, notifications (rolled back at the end)
do $test$
declare
  h uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  v_company uuid;
  j1 uuid := gen_random_uuid();
  j2 uuid := gen_random_uuid();
  j3 uuid := gen_random_uuid();
  r1 uuid;
  r2 uuid;
  v_text text;
  v_num numeric;
  v_count int;
  photo text := 'https://example.supabase.co/storage/v1/object/public/job-photos/proof/x.jpg';
  results text := '';

begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data, created_at, updated_at) values
    (h, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-home@example.com', '', '{"full_name":"Test Home","role":"homeowner"}', now(), now()),
    (c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-co@example.com', '', '{"full_name":"Test Co","role":"company"}', now(), now());

  -- ===== Verification =====
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  insert into public.companies (owner_id, name, city, services, seasons, equipment, verification_status, rating_avg)
  values (c, 'Test Plow Co', 'Toronto', '{"Driveway plowing"}', '{winter}', '{"Plow truck"}', 'verified', 5)
  returning id into v_company;
  select verification_status || ' / rating ' || rating_avg into v_text from public.companies where id = v_company;
  results := results || '1. Company tried to insert itself as verified with 5.0 rating -> ' || v_text || E'\n';

  update public.companies set verification_status = 'verified' where id = v_company;
  select verification_status into v_text from public.companies where id = v_company;
  results := results || '2. Company tried to update itself to verified -> ' || v_text || E'\n';

  update public.companies set license_number = 'BN-12345', insurance_doc_path = c::text || '/insurance.pdf', verification_status = 'pending' where id = v_company;
  select verification_status into v_text from public.companies where id = v_company;
  results := results || '3. Company submitted documents -> ' || v_text || E'\n';

  reset role;  -- Seasonly staff verifies in the dashboard
  update public.companies set verification_status = 'verified', verified_at = now(), instant_book = true where id = v_company;
  results := results || '4. Seasonly reviewer verified the company' || E'\n';
  -- Payments setup (added when cards became required): homeowner has a card, company can get paid
  insert into public.stripe_customers (user_id, customer_id, has_payment_method) values (h, 'cus_test', true);
  insert into public.payout_accounts (company_id, account_id, charges_enabled) values (v_company, 'acct_test', true);

  -- ===== Jobs =====
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  insert into public.job_requests (id, homeowner_id, season, service, location, timing, details, contact_name, contact_email, estimate_low, estimate_high) values
    (j1, h, 'winter', 'Driveway plowing', 'Toronto', 'Today', 'Job one details', 'Test Home', 'test-home@example.com', 60, 80),
    (j2, h, 'winter', 'Driveway plowing', 'Toronto', 'Today', 'Job two details', 'Test Home', 'test-home@example.com', 60, 80),
    (j3, h, 'winter', 'Driveway plowing', 'Toronto', 'Today', 'Job three details', 'Test Home', 'test-home@example.com', 60, 80);

  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  insert into public.job_responses (job_id, company_id, price, status) values (j1, v_company, 70, 'pending') returning id into r1;
  insert into public.job_responses (job_id, company_id, price, status) values (j2, v_company, 70, 'pending') returning id into r2;

  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  perform public.accept_response(r1);
  perform public.accept_response(r2);

  -- ===== Tracking + photo proof (job 1) =====
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  begin
    perform public.update_job_progress(j1, 'en_route', 20, null);
    results := results || '5. Homeowner changing job progress: ALLOWED (bad)' || E'\n';
  exception when others then
    results := results || '5. Homeowner changing job progress: blocked (good)' || E'\n';
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  perform public.update_job_progress(j1, 'en_route', 20, null);
  perform public.update_crew_location(j1, 43.65, -79.38);
  perform public.update_job_progress(j1, 'on_site', null, photo);
  begin
    perform public.update_job_progress(j1, 'completed', null, null);
    results := results || '6. Completing without an after photo: ALLOWED (bad)' || E'\n';
  exception when others then
    results := results || '6. Completing without an after photo: blocked (' || sqlerrm || ')' || E'\n';
  end;
  perform public.update_job_progress(j1, 'completed', null, photo);
  select status || ', crew at ' || crew_lat || ',' || crew_lng into v_text from public.job_requests where id = j1;
  results := results || '7. Company: on the way -> on site -> completed with photo: ' || v_text || E'\n';

  begin
    perform public.confirm_job(j1);
    results := results || '8. Company approving its own job: ALLOWED (bad)' || E'\n';
  exception when others then
    results := results || '8. Company approving its own job: blocked (good)' || E'\n';
  end;

  -- ===== Approve + review =====
  reset role;  -- the server records the Stripe payment before approval
  insert into public.payments (job_id, homeowner_id, company_id, subtotal_cents, total_cents, platform_fee_cents, company_payout_cents, stripe_payment_intent_id)
  values (j1, h, v_company, 7000, 7910, 840, 7070, 'pi_test');
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  perform public.confirm_job(j1);
  perform public.leave_review(j1, 5, 'Great job, driveway spotless!');
  select rating_avg::text || ' stars from ' || rating_count || ' review(s), ' || jobs_completed || ' job(s) done' into v_text from public.companies where id = v_company;
  results := results || '9. Homeowner approved + left 5-star review -> company now ' || v_text || E'\n';
  begin
    perform public.leave_review(j1, 1, 'second review');
    results := results || '10. Second review on same job: ALLOWED (bad)' || E'\n';
  exception when others then
    results := results || '10. Second review on same job: blocked (good)' || E'\n';
  end;

  -- ===== Dispute + re-do (job 2) =====
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  perform public.update_job_progress(j2, 'on_site', null, null);
  perform public.update_job_progress(j2, 'completed', null, photo);
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  perform public.open_dispute(j2, 'incomplete', 'redo', 'The end of the driveway was not cleared');
  select status into v_text from public.job_requests where id = j2;
  results := results || '11. Homeowner reported a problem -> job ' || v_text || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  perform public.respond_dispute(j2, 'redo_scheduled', 'Sorry! We will be back within the hour.');
  select j.status || ' / dispute ' || d.status into v_text from public.job_requests j join public.disputes d on d.job_id = j.id where j.id = j2;
  results := results || '12. Company scheduled a re-do -> job ' || v_text || E'\n';

  -- ===== Cancel + instant book (job 3) =====
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  select public.instant_book(j3) into v_text;
  results := results || '13. Instant booking with the verified company -> ' || coalesce(v_text, 'nobody') || E'\n';
  perform public.cancel_job(j3);
  select status into v_text from public.job_requests where id = j3;
  results := results || '14. Homeowner cancelled the booking -> ' || v_text || E'\n';

  -- ===== Notifications =====
  select count(*) into v_count from public.notifications;
  results := results || '15. Homeowner notifications: ' || v_count || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.notifications;
  results := results || '16. Company notifications: ' || v_count || E'\n';
  begin
    perform public.notify(c, 'spam', 'spam', '/');
    results := results || '17. Users creating notifications directly: ALLOWED (bad)' || E'\n';
  exception when others then
    results := results || '17. Users creating notifications directly: blocked (good)' || E'\n';
  end;

  reset role;
  raise exception E'TEST RESULTS (all test data rolled back):\n%', results;
end
$test$;
