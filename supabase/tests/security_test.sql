-- SECURITY TEST: tries to bypass the app by writing straight to the database (everything is rolled back)
-- Every line should say "blocked".
do $test$
declare
  h uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  v_company uuid;
  j1 uuid := gen_random_uuid();
  j2 uuid := gen_random_uuid();
  r1 uuid;
  v_text text;
  v_count int;
  results text := '';
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data, created_at, updated_at) values
    (h, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-home@example.com', '', '{"role":"homeowner"}', now(), now()),
    (c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-co@example.com', '', '{"role":"company"}', now(), now());
  insert into public.companies (owner_id, name, city, services, seasons) values (c, 'Sec Co', 'Toronto', '{"Driveway plowing"}', '{winter}') returning id into v_company;
  insert into public.job_requests (id, homeowner_id, season, service, location, timing, details, contact_name, contact_email, estimate_low, estimate_high)
  values (j1, h, 'winter', 'Driveway plowing', 'Toronto', 'Today', 'Sec job', 'T', 't@example.com', 60, 80),
         (j2, h, 'winter', 'Driveway plowing', 'Toronto', 'Today', 'Sec job 2', 'T', 't@example.com', 60, 80);
  insert into public.job_responses (job_id, company_id, price, status) values (j1, v_company, 70, 'pending') returning id into r1;

  -- A. Visitor (not logged in) creates a job directly
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin
    insert into public.job_requests (season, service, location, timing, details, contact_name, contact_email)
    values ('summer', 'Lawn mowing', 'Toronto', 'Now', 'spam', 'x', 'x@example.com');
    results := results || 'A. Visitor creating a job directly: ALLOWED (bad)' || E'\n';
  exception when others then
    results := results || 'A. Visitor creating a job directly: blocked' || E'\n';
  end;

  -- B. Homeowner creates a job directly with a fake $1 estimate (skips plan check + server pricing)
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  begin
    insert into public.job_requests (homeowner_id, season, service, location, timing, details, contact_name, contact_email, estimate_low, estimate_high)
    values (h, 'winter', 'Driveway plowing', 'Toronto', 'Today', 'cheap', 'T', 't@example.com', 1, 1);
    results := results || 'B. Homeowner creating a job directly with $1 estimate: ALLOWED (bad)' || E'\n';
  exception when others then
    results := results || 'B. Homeowner creating a job directly: blocked' || E'\n';
  end;

  -- C. Homeowner edits own job directly (price estimate / status)
  begin
    update public.job_requests set estimate_low = 1, estimate_high = 1 where id = j1;
  exception when others then null;  -- a permission error means it was blocked
  end;
  select estimate_low::text into v_text from public.job_requests where id = j1;
  results := results || 'C. Homeowner editing own job estimate -> ' || v_text || (case when v_text = '60.00' or v_text = '60' then ' (blocked)' else ' (bad)' end) || E'\n';

  -- D. Homeowner marks a quote accepted directly (skips card check)
  begin
    update public.job_responses set status = 'accepted' where id = r1;
  exception when others then null;  -- a permission error means it was blocked
  end;
  reset role;
  select status into v_text from public.job_responses where id = r1;
  results := results || 'D. Homeowner accepting a quote directly -> ' || v_text || (case when v_text = 'pending' then ' (blocked)' else ' (bad)' end) || E'\n';
  update public.job_responses set status = 'pending' where id = r1;

  -- E. Company changes its quote price directly
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  begin
    update public.job_responses set price = 999 where id = r1;
  exception when others then null;  -- a permission error means it was blocked
  end;
  reset role;
  select price::text into v_text from public.job_responses where id = r1;
  results := results || 'E. Company changing its quote price directly -> ' || v_text || (case when v_text like '70%' then ' (blocked)' else ' (bad)' end) || E'\n';

  -- F. Homeowner switches their account type to company
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  begin
    update public.profiles set role = 'company' where id = h;
  exception when others then null;  -- a permission error means it was blocked
  end;
  update public.profiles set full_name = 'New Name' where id = h;
  reset role;
  select role || ' / name ' || coalesce(full_name, '-') into v_text from public.profiles where id = h;
  results := results || 'F. Homeowner switching to company (name change should still work) -> ' || v_text || E'\n';

  -- G. User rewrites a notification's text
  insert into public.notifications (user_id, title) values (h, 'Original');
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  begin
    update public.notifications set title = 'Hacked' where user_id = h;
  exception when others then null;
  end;
  update public.notifications set read_at = now() where user_id = h;
  reset role;
  select title || ' / read ' || (read_at is not null)::text into v_text from public.notifications where user_id = h;
  results := results || 'G. User rewriting a notification (marking read should still work) -> ' || v_text || E'\n';

  -- H. Company inserts an already-accepted quote
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  begin
    insert into public.job_responses (job_id, company_id, price, status) values (j2, v_company, 70, 'accepted');
    results := results || 'H. Company sending an already-accepted quote: ALLOWED (bad)' || E'\n';
  exception when others then
    results := results || 'H. Company sending an already-accepted quote: blocked' || E'\n';
  end;

  reset role;
  raise exception E'SECURITY TEST RESULTS (all test data rolled back):\n%', results;
end
$test$;
