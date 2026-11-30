-- 011: AI photo quotes. The server saves each analysis so it can't be faked from the browser,
-- then copies it onto the job so companies see what the AI noticed.

create table public.ai_photo_assessments (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  photo_url  text not null,
  season     text not null check (season in ('winter', 'summer')),
  result     jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, photo_url)
);
alter table public.ai_photo_assessments enable row level security; -- server only

alter table public.job_requests add column ai_assessment jsonb;
grant select (ai_assessment) on public.job_requests to authenticated;
