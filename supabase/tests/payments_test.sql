-- PAYMENTS RULES TEST (everything is rolled back at the end)
do $test$
declare
  h uuid := gen_random_uuid();
  h2 uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  v_company uuid;
  j1 uuid := gen_random_uuid();
  j2 uuid := gen_random_uuid();
  r1 uuid;
  r2 uuid;
  v_text text;
  v_count int;
  photo text := 'https://x.supabase.co/storage/v1/object/public/job-photos/proof/a.jpg';
  results text := '';
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data, created_at, updated_at) values
    (h,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 't-home@example.com', '', '{"role":"homeowner"}', now(), now()),
    (h2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 't-other@example.com', '', '{"role":"homeowner"}', now(), now()),
    (c,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 't-co@example.com', '', '{"role":"company"}', now(), now());
  insert into public.companies (owner_id, name, city, services, seasons) values (c, 'Pay Test Co', 'Toronto', '{"Driveway plowing"}', '{winter}') returning id into v_company;
  insert into public.job_requests (id, homeowner_id, season, service, location, timing, details, contact_name, contact_email, estimate_low, estimate_high) values
    (j1, h, 'winter', 'Driveway plowing', 'Toronto', 'Today', 'Pay test job 1', 'T', 't@example.com', 60, 80),
    (j2, h, 'winter', 'Driveway plowing', 'Toronto', 'Today', 'Pay test job 2', 'T', 't@example.com', 60, 80);
  insert into public.job_responses (job_id, company_id, price, status) values (j1, v_company, 70, 'pending') returning id into r1;
  insert into public.job_responses (job_id, company_id, price, status) values (j2, v_company, 70, 'pending') returning id into r2;

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  begin
    perform public.accept_response(r1);
    results := results || '1. Accept without a card: ALLOWED (bad)' || E'\n';
  exception when others then
    results := results || '1. Accept without a card: blocked (' || sqlerrm || ')' || E'\n';
  end;

  reset role;
  insert into public.stripe_customers (user_id, customer_id, has_payment_method) values (h, 'cus_test', true);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  begin
    perform public.accept_response(r1);
    results := results || '2. Accept when company has no payouts: ALLOWED (bad)' || E'\n';
  exception when others then
    results := results || '2. Accept when company has no payouts: blocked (' || sqlerrm || ')' || E'\n';
  end;

  reset role;
  insert into public.payout_accounts (company_id, account_id, charges_enabled) values (v_company, 'acct_test', true);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  perform public.accept_response(r1);
  perform public.accept_response(r2);
  results := results || '3. With card + company payouts ready, accepting works' || E'\n';

  begin
    insert into public.payments (job_id, homeowner_id, company_id, subtotal_cents, total_cents, platform_fee_cents, company_payout_cents)
    values (j1, h, v_company, 1, 1, 0, 1);
    results := results || '4. User writing a fake payment: ALLOWED (bad)' || E'\n';
  exception when others then
    results := results || '4. User writing a fake payment: blocked (good)' || E'\n';
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  perform public.update_job_progress(j1, 'on_site', null, null);
  perform public.update_job_progress(j1, 'completed', null, photo);
  perform public.update_job_progress(j2, 'on_site', null, null);
  perform public.update_job_progress(j2, 'completed', null, photo);

  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  begin
    perform public.confirm_job(j1);
    results := results || '5. Approving without paying: ALLOWED (bad)' || E'\n';
  exception when others then
    results := results || '5. Approving without paying: blocked (' || sqlerrm || ')' || E'\n';
  end;

  reset role;  -- the server records the Stripe payment with the secret key
  insert into public.payments (job_id, homeowner_id, company_id, subtotal_cents, tax_cents, tax_label, tip_cents, total_cents, platform_fee_cents, company_payout_cents, stripe_payment_intent_id)
  values (j1, h, v_company, 7000, 910, 'HST 13%', 1050, 8960, 840, 8120, 'pi_test');
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  perform public.confirm_job(j1);
  select status into v_text from public.job_requests where id = j1;
  results := results || '6. After payment is recorded, approving works -> ' || v_text || E'\n';

  select count(*) into v_count from public.payments;
  results := results || '7. Homeowner sees their payments: ' || v_count || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.payments;
  results := results || '8. Company sees payments for its jobs: ' || v_count || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', h2, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.payments;
  results := results || '9. A different homeowner sees: ' || v_count || ' payments (should be 0)' || E'\n';

  -- Unpaid job: problem resolved -> goes back to completed so it still gets paid
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  perform public.open_dispute(j2, 'quality', 'other', 'Missed a spot');
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  perform public.respond_dispute(j2, 'resolved', 'Fixed it.');
  select status into v_text from public.job_requests where id = j2;
  results := results || '10. Unpaid job after problem resolved -> ' || v_text || ' (still needs payment)' || E'\n';

  reset role;
  raise exception E'TEST RESULTS (all test data rolled back):\n%', results;
end
$test$;
