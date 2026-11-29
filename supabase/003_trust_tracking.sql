-- =========================================================
-- SEASONLY MIGRATION 003
-- Trust & quality: job tracking, live location, photo proof, reviews,
-- guarantee/disputes, provider verification, notifications
-- =========================================================

-- ---------- Job lifecycle, tracking and photo proof ----------
alter table public.job_requests drop constraint job_requests_status_check;
alter table public.job_requests add constraint job_requests_status_check
  check (status in ('open', 'matched', 'en_route', 'on_site', 'completed', 'confirmed', 'disputed', 'cancelled'));

alter table public.job_requests
  add column eta_minutes      int check (eta_minutes between 1 and 600),
  add column en_route_at      timestamptz,
  add column on_site_at       timestamptz,
  add column completed_at     timestamptz,
  add column confirmed_at     timestamptz,
  add column before_photo_url text,
  add column after_photo_url  text,
  add column crew_lat         double precision,
  add column crew_lng         double precision,
  add column crew_location_at timestamptz;

grant select (eta_minutes, en_route_at, on_site_at, completed_at, confirmed_at, before_photo_url, after_photo_url,
              crew_lat, crew_lng, crew_location_at)
  on public.job_requests to authenticated;

-- ---------- Companies: verification + ratings ----------
alter table public.companies
  add column license_number      text check (char_length(license_number) <= 50),
  add column insurance_doc_path  text,
  add column verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  add column verified_at         timestamptz,
  add column rating_avg          numeric(3,2) not null default 0,
  add column rating_count        int not null default 0,
  add column jobs_completed      int not null default 0;

-- Companies can't mark themselves verified or change their own ratings.
-- (Inside our own database functions current_user is the owner, so they can.)
create function public.protect_company_fields()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.rating_avg := 0;
      new.rating_count := 0;
      new.jobs_completed := 0;
      new.verified_at := null;
      new.verification_status := case when new.insurance_doc_path is not null then 'pending' else 'unverified' end;
    else
      new.rating_avg := old.rating_avg;
      new.rating_count := old.rating_count;
      new.jobs_completed := old.jobs_completed;
      new.verified_at := old.verified_at;
      if new.verification_status is distinct from old.verification_status
         and not (new.verification_status = 'pending' and new.insurance_doc_path is not null) then
        new.verification_status := old.verification_status;
      end if;
      -- Changing the licence or insurance document sends the company back for review
      if old.verification_status = 'verified'
         and (new.license_number is distinct from old.license_number
              or new.insurance_doc_path is distinct from old.insurance_doc_path) then
        new.verification_status := 'pending';
        new.verified_at := null;
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger protect_company_fields
  before insert or update on public.companies
  for each row execute procedure public.protect_company_fields();

-- ---------- Private storage for verification documents ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('company-docs', 'company-docs', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

create policy "Companies upload their own documents" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'company-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Companies view their own documents" on storage.objects
  for select to authenticated
  using (bucket_id = 'company-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- Helpers ----------
-- Is the current user the homeowner or the booked company for this job?
create function public.job_role(p_job_id uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select case
    when j.homeowner_id = auth.uid() then 'homeowner'
    when c.owner_id = auth.uid() then 'company'
  end
  from public.job_requests j
  left join public.job_responses r on r.id = j.accepted_response_id
  left join public.companies c on c.id = r.company_id
  where j.id = p_job_id;
$$;

-- ---------- Notifications ----------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null,
  body        text,
  link        text,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy "Users see their own notifications" on public.notifications
  for select using (user_id = (select auth.uid()));
create policy "Users mark their own notifications read" on public.notifications
  for update using (user_id = (select auth.uid()));

create function public.notify(p_user uuid, p_title text, p_body text, p_link text)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.notifications (user_id, title, body, link)
  select p_user, p_title, p_body, p_link where p_user is not null;
$$;

-- Quotes and bookings create notifications automatically
create function public.notify_on_response()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_job public.job_requests;
  v_company public.companies;
begin
  select * into v_job from public.job_requests where id = new.job_id;
  select * into v_company from public.companies where id = new.company_id;

  if tg_op = 'INSERT' and new.status = 'pending' then
    perform public.notify(v_job.homeowner_id, 'New quote: ' || v_company.name,
      v_company.name || ' quoted $' || coalesce(new.price::text, '?') || ' for ' || v_job.service || '.', '/dashboard');
  end if;

  if new.status = 'accepted' then
    if tg_op = 'INSERT' then
      -- Instant booking: tell both sides
      perform public.notify(v_company.owner_id, 'You''re booked!',
        v_job.service || ' in ' || v_job.location || ' for $' || coalesce(new.price::text, '?') || '.', '/jobs/' || v_job.id);
      perform public.notify(v_job.homeowner_id, 'Booked with ' || v_company.name,
        'Your ' || v_job.service || ' is booked.', '/jobs/' || v_job.id);
    elsif old.status <> 'accepted' then
      -- Homeowner accepted a quote: tell the company
      perform public.notify(v_company.owner_id, 'You''re booked!',
        v_job.service || ' in ' || v_job.location || ' for $' || coalesce(new.price::text, '?') || '.', '/jobs/' || v_job.id);
    end if;
  end if;
  return new;
end;
$$;

create trigger notify_on_response
  after insert or update on public.job_responses
  for each row execute procedure public.notify_on_response();

-- ---------- Company updates job progress (with photo proof) ----------
create function public.update_job_progress(p_job_id uuid, p_status text, p_eta_minutes int default null, p_photo_url text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_job public.job_requests;
begin
  if public.job_role(p_job_id) is distinct from 'company' then
    raise exception 'Only the booked company can update this job.';
  end if;
  select * into v_job from public.job_requests where id = p_job_id;

  if p_photo_url is not null and p_photo_url not like '%/storage/v1/object/public/job-photos/%' then
    raise exception 'Invalid photo.';
  end if;

  if p_status = 'en_route' and v_job.status = 'matched' then
    update public.job_requests
       set status = 'en_route', en_route_at = now(), eta_minutes = p_eta_minutes
     where id = p_job_id;
    perform public.notify(v_job.homeowner_id, 'Your crew is on the way',
      coalesce('Arriving in about ' || p_eta_minutes || ' minutes.', 'They''re heading to you now.'), '/jobs/' || p_job_id);

  elsif p_status = 'on_site' and v_job.status in ('matched', 'en_route') then
    update public.job_requests
       set status = 'on_site', on_site_at = now(), before_photo_url = coalesce(p_photo_url, before_photo_url)
     where id = p_job_id;
    perform public.notify(v_job.homeowner_id, 'Your crew has arrived', 'Work on your ' || v_job.service || ' has started.', '/jobs/' || p_job_id);

  elsif p_status = 'completed' and v_job.status = 'on_site' then
    if p_photo_url is null then
      raise exception 'An after photo is required as proof of service.';
    end if;
    update public.job_requests
       set status = 'completed', completed_at = now(), after_photo_url = p_photo_url
     where id = p_job_id;
    perform public.notify(v_job.homeowner_id, 'Job complete: please review',
      'Check the after photo and approve the work, or report a problem.', '/jobs/' || p_job_id);

  else
    raise exception 'That update isn''t possible right now.';
  end if;
end;
$$;

-- ---------- Live crew location ----------
create function public.update_crew_location(p_job_id uuid, p_lat double precision, p_lng double precision)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.job_role(p_job_id) is distinct from 'company' then
    raise exception 'Only the booked company can share location for this job.';
  end if;
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Invalid location.';
  end if;
  update public.job_requests
     set crew_lat = p_lat, crew_lng = p_lng, crew_location_at = now()
   where id = p_job_id and status in ('en_route', 'on_site');
end;
$$;

-- ---------- Homeowner approves the work ----------
create function public.confirm_job(p_job_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_company public.companies;
begin
  if public.job_role(p_job_id) is distinct from 'homeowner' then
    raise exception 'Only the homeowner can approve this job.';
  end if;
  update public.job_requests
     set status = 'confirmed', confirmed_at = now(), crew_lat = null, crew_lng = null
   where id = p_job_id and status = 'completed';
  if not found then
    raise exception 'This job can''t be approved right now.';
  end if;

  select c.* into v_company
  from public.job_requests j
  join public.job_responses r on r.id = j.accepted_response_id
  join public.companies c on c.id = r.company_id
  where j.id = p_job_id;

  update public.companies set jobs_completed = jobs_completed + 1 where id = v_company.id;
  perform public.notify(v_company.owner_id, 'Job approved', 'The homeowner approved your work.', '/jobs/' || p_job_id);
end;
$$;

-- ---------- Homeowner cancels ----------
create function public.cancel_job(p_job_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_owner uuid;
begin
  if public.job_role(p_job_id) is distinct from 'homeowner' then
    raise exception 'Only the homeowner can cancel this job.';
  end if;

  select c.owner_id into v_owner
  from public.job_requests j
  join public.job_responses r on r.id = j.accepted_response_id
  join public.companies c on c.id = r.company_id
  where j.id = p_job_id;

  update public.job_requests set status = 'cancelled' where id = p_job_id and status in ('open', 'matched');
  if not found then
    raise exception 'This job can no longer be cancelled.';
  end if;
  update public.job_responses set status = 'declined' where job_id = p_job_id and status = 'pending';
  perform public.notify(v_owner, 'Job cancelled', 'The homeowner cancelled this booking.', '/jobs/' || p_job_id);
end;
$$;

-- ---------- Reviews ----------
create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  job_id        uuid not null unique references public.job_requests(id) on delete cascade,
  company_id    uuid not null references public.companies(id) on delete cascade,
  homeowner_id  uuid not null references public.profiles(id) on delete cascade,
  rating        int not null check (rating between 1 and 5),
  comment       text check (char_length(comment) <= 1000),
  created_at    timestamptz not null default now()
);
create index on public.reviews (company_id, created_at desc);
alter table public.reviews enable row level security;
create policy "Reviews are public" on public.reviews for select using (true);

create function public.leave_review(p_job_id uuid, p_rating int, p_comment text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_company_id uuid;
  v_owner uuid;
begin
  if public.job_role(p_job_id) is distinct from 'homeowner' then
    raise exception 'Only the homeowner can review this job.';
  end if;
  select r.company_id, c.owner_id into v_company_id, v_owner
  from public.job_requests j
  join public.job_responses r on r.id = j.accepted_response_id
  join public.companies c on c.id = r.company_id
  where j.id = p_job_id and j.status = 'confirmed';
  if v_company_id is null then
    raise exception 'You can review a job after approving it.';
  end if;

  insert into public.reviews (job_id, company_id, homeowner_id, rating, comment)
  values (p_job_id, v_company_id, auth.uid(), p_rating, nullif(trim(p_comment), ''));

  update public.companies
     set rating_avg = (select round(avg(rating), 2) from public.reviews where company_id = v_company_id),
         rating_count = (select count(*) from public.reviews where company_id = v_company_id)
   where id = v_company_id;

  perform public.notify(v_owner, 'New ' || p_rating || '-star review', coalesce(nullif(trim(p_comment), ''), 'No comment.'), '/dashboard');
end;
$$;

-- ---------- Seasonly Guarantee: disputes ----------
create table public.disputes (
  id               uuid primary key default gen_random_uuid(),
  job_id           uuid not null unique references public.job_requests(id) on delete cascade,
  reason           text not null check (reason in ('no_show', 'incomplete', 'damage', 'quality', 'other')),
  resolution       text not null check (resolution in ('redo', 'refund', 'other')),
  details          text check (char_length(details) <= 1000),
  status           text not null default 'open' check (status in ('open', 'redo_scheduled', 'refunded', 'resolved')),
  company_response text check (char_length(company_response) <= 1000),
  created_at       timestamptz not null default now(),
  resolved_at      timestamptz
);
alter table public.disputes enable row level security;
create policy "Job parties can view disputes" on public.disputes
  for select using (public.job_role(job_id) is not null);

create function public.open_dispute(p_job_id uuid, p_reason text, p_resolution text, p_details text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_owner uuid;
begin
  if public.job_role(p_job_id) is distinct from 'homeowner' then
    raise exception 'Only the homeowner can report a problem.';
  end if;

  update public.job_requests set status = 'disputed'
   where id = p_job_id and status in ('en_route', 'on_site', 'completed', 'confirmed');
  if not found then
    raise exception 'You can report a problem once work has started.';
  end if;

  insert into public.disputes (job_id, reason, resolution, details)
  values (p_job_id, p_reason, p_resolution, nullif(trim(p_details), ''));

  select c.owner_id into v_owner
  from public.job_requests j
  join public.job_responses r on r.id = j.accepted_response_id
  join public.companies c on c.id = r.company_id
  where j.id = p_job_id;
  perform public.notify(v_owner, 'A homeowner reported a problem',
    'Please review and respond under the Seasonly Guarantee.', '/jobs/' || p_job_id);
end;
$$;

create function public.respond_dispute(p_job_id uuid, p_status text, p_response text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_homeowner uuid;
begin
  if public.job_role(p_job_id) is distinct from 'company' then
    raise exception 'Only the booked company can respond.';
  end if;
  if p_status not in ('redo_scheduled', 'refunded', 'resolved') then
    raise exception 'Invalid response.';
  end if;

  update public.disputes
     set status = p_status,
         company_response = nullif(trim(p_response), ''),
         resolved_at = case when p_status = 'redo_scheduled' then null else now() end
   where job_id = p_job_id and status = 'open';
  if not found then
    raise exception 'There is no open problem report for this job.';
  end if;

  -- A re-do puts the job back on the timeline; otherwise it's closed as approved
  update public.job_requests
     set status = case when p_status = 'redo_scheduled' then 'matched' else 'confirmed' end,
         confirmed_at = case when p_status = 'redo_scheduled' then null else now() end,
         en_route_at = case when p_status = 'redo_scheduled' then null else en_route_at end,
         on_site_at = case when p_status = 'redo_scheduled' then null else on_site_at end,
         completed_at = case when p_status = 'redo_scheduled' then null else completed_at end
   where id = p_job_id
   returning homeowner_id into v_homeowner;

  perform public.notify(v_homeowner,
    case p_status when 'redo_scheduled' then 'Re-do scheduled' when 'refunded' then 'Refund issued' else 'Problem resolved' end,
    coalesce(nullif(trim(p_response), ''), 'The company responded to your report.'), '/jobs/' || p_job_id);
end;
$$;

-- ---------- Instant booking: only verified, well-rated companies ----------
create or replace function public.instant_book(p_job_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_job public.job_requests;
  v_company public.companies;
  v_price numeric(10,2);
  v_response_id uuid;
begin
  select * into v_job from public.job_requests
   where id = p_job_id and homeowner_id = auth.uid() and status = 'open';
  if v_job.id is null or v_job.estimate_low is null then
    return null;
  end if;

  select c.* into v_company
  from public.companies c
  where c.instant_book
    and c.accepting_jobs
    and c.verification_status = 'verified'
    and (c.rating_count < 5 or c.rating_avg >= 3.5)
    and v_job.service = any (c.services)
    and v_job.season = any (c.seasons)
    and v_job.location ilike '%' || c.city || '%'
    and (
      select count(*) from public.job_responses r
      where r.company_id = c.id and r.status = 'accepted' and r.created_at > now() - interval '1 day'
    ) < c.max_jobs_per_day
  order by c.rating_avg desc, c.insured desc, c.crew_size desc, c.surge_multiplier asc
  limit 1;

  if v_company.id is null then
    return null;
  end if;

  v_price := least(round(((v_job.estimate_low + v_job.estimate_high) / 2) * v_company.surge_multiplier), v_job.estimate_high);

  insert into public.job_responses (job_id, company_id, price, message, status)
  values (p_job_id, v_company.id, v_price, 'Booked instantly at the upfront price.', 'accepted')
  returning id into v_response_id;

  update public.job_requests
     set status = 'matched', accepted_response_id = v_response_id
   where id = p_job_id;

  return v_company.name;
end;
$$;

-- ---------- Function permissions ----------
revoke execute on function public.notify(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.update_job_progress(uuid, text, int, text) from public, anon;
revoke execute on function public.update_crew_location(uuid, double precision, double precision) from public, anon;
revoke execute on function public.confirm_job(uuid) from public, anon;
revoke execute on function public.cancel_job(uuid) from public, anon;
revoke execute on function public.leave_review(uuid, int, text) from public, anon;
revoke execute on function public.open_dispute(uuid, text, text, text) from public, anon;
revoke execute on function public.respond_dispute(uuid, text, text) from public, anon;
grant execute on function public.update_job_progress(uuid, text, int, text) to authenticated;
grant execute on function public.update_crew_location(uuid, double precision, double precision) to authenticated;
grant execute on function public.confirm_job(uuid) to authenticated;
grant execute on function public.cancel_job(uuid) to authenticated;
grant execute on function public.leave_review(uuid, int, text) to authenticated;
grant execute on function public.open_dispute(uuid, text, text, text) to authenticated;
grant execute on function public.respond_dispute(uuid, text, text) to authenticated;
