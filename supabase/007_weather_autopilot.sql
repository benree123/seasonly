-- 007: Weather intelligence: Storm Autopilot, freeze-thaw salting, Slip-and-Fall Shield records.

-- ---------- Storm Autopilot: one rule per homeowner ----------
create table public.autopilot_rules (
  id                uuid primary key default gen_random_uuid(),
  homeowner_id      uuid not null unique references public.profiles(id) on delete cascade,
  location          text not null,
  place_label       text,
  lat               double precision not null,
  lng               double precision not null,
  service           text not null default 'Driveway plowing',
  property_size     text not null default 'medium' check (property_size in ('small', 'medium', 'large', 'xlarge')),
  threshold_cm      int  not null default 5 check (threshold_cm between 1 and 50),
  salt_on_freeze    boolean not null default true,
  active            boolean not null default true,
  last_storm_job_at timestamptz,
  last_salt_job_at  timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
alter table public.autopilot_rules enable row level security;
create policy "Homeowners see their autopilot" on public.autopilot_rules
  for select using (homeowner_id = (select auth.uid()));
create policy "Homeowners create their autopilot" on public.autopilot_rules
  for insert with check (homeowner_id = (select auth.uid()) and last_storm_job_at is null and last_salt_job_at is null);
create policy "Homeowners edit their autopilot" on public.autopilot_rules
  for update using (homeowner_id = (select auth.uid()));
-- Homeowners may only change their settings; trigger timestamps are written by the server
revoke update on public.autopilot_rules from anon, authenticated;
grant update (location, place_label, lat, lng, service, property_size, threshold_cm, salt_on_freeze, active, updated_at)
  on public.autopilot_rules to authenticated;

-- Jobs created automatically are labelled so everyone can see why they exist
alter table public.job_requests
  add column auto_trigger text check (auto_trigger in ('autopilot', 'freeze_thaw'));
grant select (auto_trigger) on public.job_requests to authenticated;

-- ---------- Slip-and-Fall Shield: weather recorded at each stage of a winter job ----------
create table public.job_weather_log (
  id                   bigint generated always as identity primary key,
  job_id               uuid not null references public.job_requests(id) on delete cascade,
  stage                text not null check (stage in ('requested', 'en_route', 'on_site', 'completed')),
  captured_at          timestamptz not null default now(),
  place_label          text,
  temperature_c        numeric(5,1),
  feels_like_c         numeric(5,1),
  snowfall_cm_24h      numeric(6,1),
  snow_depth_cm        numeric(6,1),
  precipitation_mm_24h numeric(6,1),
  wind_kmh             numeric(5,1),
  conditions           text,
  unique (job_id, stage)
);
alter table public.job_weather_log enable row level security;
create policy "Job parties see the weather record" on public.job_weather_log
  for select using (public.job_role(job_id) in ('homeowner', 'company'));

-- ---------- Small key/value store for background work (e.g. last weather sweep) ----------
create table public.app_state (
  key        text primary key,
  updated_at timestamptz not null default now()
);
alter table public.app_state enable row level security; -- no policies: server only
