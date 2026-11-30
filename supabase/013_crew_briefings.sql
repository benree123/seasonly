-- 013: AI crew briefings for booked jobs (written by the server, read by the booked company)
create table public.job_briefings (
  job_id     uuid primary key references public.job_requests(id) on delete cascade,
  briefing   jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.job_briefings enable row level security;
create policy "Booked company sees the briefing" on public.job_briefings
  for select using (public.job_role(job_id) = 'company');
