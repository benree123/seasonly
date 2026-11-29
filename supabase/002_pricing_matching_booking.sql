-- =========================================================
-- SEASONLY MIGRATION 002
-- Upfront pricing, provider tools, smart matching, quotes & instant booking
-- =========================================================

-- ---------- Companies: capabilities, availability, pricing ----------
alter table public.companies
  add column equipment         text[]       not null default '{}',
  add column crew_size         int          not null default 1    check (crew_size between 1 and 100),
  add column insured           boolean      not null default false,
  add column service_radius_km int          not null default 15   check (service_radius_km between 1 and 200),
  add column max_jobs_per_day  int          not null default 5    check (max_jobs_per_day between 1 and 100),
  add column accepting_jobs    boolean      not null default true,
  add column surge_multiplier  numeric(3,2) not null default 1.00 check (surge_multiplier between 1.00 and 2.00),
  add column instant_book      boolean      not null default false;

-- ---------- Job requests: size, frequency, snow depth, upfront estimate ----------
alter table public.job_requests
  add column property_size  text not null default 'medium' check (property_size in ('small', 'medium', 'large', 'xlarge')),
  add column frequency      text not null default 'one-time' check (frequency in ('one-time', 'weekly', 'biweekly', 'seasonal')),
  add column snow_depth_cm  int check (snow_depth_cm between 0 and 200),
  add column estimate_low   numeric(10,2),
  add column estimate_high  numeric(10,2);

-- ---------- Job responses: start note + "passed" (company skipped the job) ----------
alter table public.job_responses add column start_note text;
alter table public.job_responses drop constraint job_responses_status_check;
alter table public.job_responses add constraint job_responses_status_check
  check (status in ('pending', 'accepted', 'declined', 'passed'));

alter table public.job_requests
  add column accepted_response_id uuid references public.job_responses(id) on delete set null;

-- ---------- Helper used by security rules (runs without RLS to avoid rule loops) ----------
create function public.company_responded_to(p_job_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.job_responses r
    join public.companies c on c.id = r.company_id
    where r.job_id = p_job_id and c.owner_id = auth.uid()
  );
$$;

-- Companies keep seeing jobs they quoted on, even after the job is no longer open
create policy "Companies can view jobs they responded to" on public.job_requests
  for select using (public.company_responded_to(id));

-- ---------- Contact privacy ----------
-- Nobody can read homeowners' contact details directly through the API anymore.
-- They are only available through get_job_contact() to the homeowner, or to the company whose quote was accepted.
revoke select on public.job_requests from anon, authenticated;
grant select (id, homeowner_id, season, service, location, timing, details, photo_url, status, created_at,
              property_size, frequency, snow_depth_cm, estimate_low, estimate_high, accepted_response_id)
  on public.job_requests to authenticated;

create function public.get_job_contact(p_job_id uuid)
returns table (contact_name text, contact_email text)
language sql stable security definer set search_path = ''
as $$
  select j.contact_name, j.contact_email
  from public.job_requests j
  where j.id = p_job_id
    and (
      j.homeowner_id = auth.uid()
      or exists (
        select 1 from public.job_responses r
        join public.companies c on c.id = r.company_id
        where r.id = j.accepted_response_id and c.owner_id = auth.uid()
      )
    );
$$;

-- ---------- Homeowner accepts a quote (all-or-nothing) ----------
create function public.accept_response(p_response_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_job_id uuid;
begin
  select r.job_id into v_job_id
  from public.job_responses r
  join public.job_requests j on j.id = r.job_id
  where r.id = p_response_id
    and r.status = 'pending'
    and j.status = 'open'
    and j.homeowner_id = auth.uid();

  if v_job_id is null then
    raise exception 'This quote can no longer be accepted.';
  end if;

  update public.job_responses
     set status = case when id = p_response_id then 'accepted' else 'declined' end
   where job_id = v_job_id and status = 'pending';

  update public.job_requests
     set status = 'matched', accepted_response_id = p_response_id
   where id = v_job_id;
end;
$$;

-- ---------- Instant booking with the best available instant-book company ----------
create function public.instant_book(p_job_id uuid)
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
    and v_job.service = any (c.services)
    and v_job.season = any (c.seasons)
    and v_job.location ilike '%' || c.city || '%'
    and (
      select count(*) from public.job_responses r
      where r.company_id = c.id and r.status = 'accepted' and r.created_at > now() - interval '1 day'
    ) < c.max_jobs_per_day
  order by c.insured desc, c.crew_size desc, c.surge_multiplier asc
  limit 1;

  if v_company.id is null then
    return null;
  end if;

  -- Upfront price: middle of the estimate, with the company's surge, never above the quoted range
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

-- Only logged-in users can call these functions
revoke execute on function public.get_job_contact(uuid) from public, anon;
revoke execute on function public.accept_response(uuid) from public, anon;
revoke execute on function public.instant_book(uuid) from public, anon;
grant execute on function public.get_job_contact(uuid) to authenticated;
grant execute on function public.accept_response(uuid) to authenticated;
grant execute on function public.instant_book(uuid) to authenticated;
