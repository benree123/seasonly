-- =========================================================
-- SEASONLY DATABASE SCHEMA
-- Run in the Supabase SQL Editor. Kept in the repo as documentation.
-- =========================================================

-- ---------- 1. PROFILES: one row per user ----------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  phone       text,
  role        text not null default 'homeowner' check (role in ('homeowner', 'company')),
  created_at  timestamptz not null default now()
);

-- ---------- 2. COMPANIES: snow removal & landscaping businesses ----------
create table public.companies (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references public.profiles(id) on delete cascade,
  name         text not null,
  description  text,
  city         text not null,
  postal_code  text,
  phone        text,
  services     text[] not null default '{}',
  seasons      text[] not null default '{winter,summer}',
  created_at   timestamptz not null default now()
);

-- ---------- 3. JOB REQUESTS: what homeowners ask for ----------
create table public.job_requests (
  id             uuid primary key default gen_random_uuid(),
  homeowner_id   uuid references public.profiles(id) on delete set null,
  season         text not null check (season in ('winter', 'summer')),
  service        text not null,
  location       text not null,
  timing         text not null,
  details        text not null,
  photo_url      text,
  contact_name   text,
  contact_email  text,
  status         text not null default 'open' check (status in ('open', 'matched', 'completed', 'cancelled')),
  created_at     timestamptz not null default now()
);

-- ---------- 4. JOB RESPONSES: companies responding to jobs ----------
create table public.job_responses (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references public.job_requests(id) on delete cascade,
  company_id  uuid not null references public.companies(id) on delete cascade,
  price       numeric(10, 2),
  message     text,
  status      text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at  timestamptz not null default now(),
  unique (job_id, company_id)
);

-- ---------- Indexes ----------
create index on public.companies (owner_id);
create index on public.job_requests (homeowner_id);
create index on public.job_requests (status, season);
create index on public.job_responses (job_id);
create index on public.job_responses (company_id);

-- ---------- Row Level Security ----------
alter table public.profiles      enable row level security;
alter table public.companies     enable row level security;
alter table public.job_requests  enable row level security;
alter table public.job_responses enable row level security;

create policy "Users can view own profile" on public.profiles
  for select using ((select auth.uid()) = id);
create policy "Users can update own profile" on public.profiles
  for update using ((select auth.uid()) = id);

create policy "Anyone can view companies" on public.companies
  for select using (true);
create policy "Owners can create their company" on public.companies
  for insert with check ((select auth.uid()) = owner_id);
create policy "Owners can update their company" on public.companies
  for update using ((select auth.uid()) = owner_id);
create policy "Owners can delete their company" on public.companies
  for delete using ((select auth.uid()) = owner_id);

create policy "Anyone can submit a job request" on public.job_requests
  for insert with check (homeowner_id is null or homeowner_id = (select auth.uid()));
create policy "Homeowners can view own requests" on public.job_requests
  for select using (homeowner_id = (select auth.uid()));
create policy "Companies can view open jobs" on public.job_requests
  for select using (
    status = 'open'
    and exists (select 1 from public.companies c where c.owner_id = (select auth.uid()))
  );
create policy "Homeowners can update own requests" on public.job_requests
  for update using (homeowner_id = (select auth.uid()));

create policy "Companies can respond to jobs" on public.job_responses
  for insert with check (
    exists (select 1 from public.companies c where c.id = company_id and c.owner_id = (select auth.uid()))
  );
create policy "Companies can view own responses" on public.job_responses
  for select using (
    exists (select 1 from public.companies c where c.id = company_id and c.owner_id = (select auth.uid()))
  );
create policy "Companies can update own responses" on public.job_responses
  for update using (
    exists (select 1 from public.companies c where c.id = company_id and c.owner_id = (select auth.uid()))
  );
create policy "Homeowners can view responses to their jobs" on public.job_responses
  for select using (
    exists (select 1 from public.job_requests j where j.id = job_id and j.homeowner_id = (select auth.uid()))
  );
create policy "Homeowners can accept or decline responses" on public.job_responses
  for update using (
    exists (select 1 from public.job_requests j where j.id = job_id and j.homeowner_id = (select auth.uid()))
  );

-- ---------- Auto-create a profile on sign-up ----------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    case when new.raw_user_meta_data ->> 'role' = 'company' then 'company' else 'homeowner' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------- Storage: job photos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('job-photos', 'job-photos', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

create policy "Anyone can upload job photos" on storage.objects
  for insert with check (bucket_id = 'job-photos');
create policy "Anyone can view job photos" on storage.objects
  for select using (bucket_id = 'job-photos');

-- ---------- Company rules (added later) ----------
alter table public.companies add constraint companies_owner_unique unique (owner_id);

drop policy "Owners can create their company" on public.companies;
create policy "Company accounts can create their company" on public.companies
  for insert with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'company')
  );
