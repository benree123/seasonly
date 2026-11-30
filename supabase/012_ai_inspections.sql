-- 012: AI inspector. Before/after photo checks saved by the server, visible to both sides of the job.
create table public.job_inspections (
  id              uuid primary key default gen_random_uuid(),
  job_id          uuid not null references public.job_requests(id) on delete cascade,
  after_photo_url text not null,
  result          jsonb not null,
  created_at      timestamptz not null default now(),
  unique (job_id, after_photo_url)
);
create index on public.job_inspections (job_id, created_at desc);
alter table public.job_inspections enable row level security;
create policy "Job parties see inspections" on public.job_inspections
  for select using (public.job_role(job_id) in ('homeowner', 'company'));
