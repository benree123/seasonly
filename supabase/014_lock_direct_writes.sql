-- 014: LOCK DIRECT WRITES
-- Users can no longer write these tables straight from the browser.
-- Every change now goes through Seasonly's server (which checks login, plan, card and price)
-- or through the database's own safe functions (accept_response, update_job_progress, confirm_job, ...).

-- ---------- Job requests: only the server creates jobs; only safe functions change them ----------
drop policy if exists "Anyone can submit a job request" on public.job_requests;
drop policy if exists "Homeowners can update own requests" on public.job_requests;
revoke insert, update, delete on public.job_requests from anon, authenticated;

-- ---------- Quotes: only the server creates them; only accept_response changes them ----------
drop policy if exists "Companies can respond to jobs" on public.job_responses;
drop policy if exists "Companies can update own responses" on public.job_responses;
drop policy if exists "Homeowners can accept or decline responses" on public.job_responses;
revoke insert, update, delete on public.job_responses from anon, authenticated;

-- ---------- Profiles: users can edit their name and phone, not their account type ----------
revoke update on public.profiles from anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- ---------- Notifications: users can only mark them read ----------
revoke insert, update, delete on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------- Job photos: only signed-in users upload; nobody can list everyone's photos ----------
-- (Photos still open by their private random link, because the bucket serves public URLs.)
drop policy if exists "Anyone can upload job photos" on storage.objects;
drop policy if exists "Anyone can view job photos" on storage.objects;
create policy "Signed-in users upload job photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'job-photos');
