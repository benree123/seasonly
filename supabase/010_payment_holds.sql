-- 010: Reserve (authorize) the job price on the homeowner's card at booking; charge it after the job.

create table public.job_payment_holds (
  job_id            uuid primary key references public.job_requests(id) on delete cascade,
  payment_intent_id text unique,
  amount_cents      int not null check (amount_cents >= 0),
  status            text not null check (status in ('authorized', 'captured', 'released', 'failed', 'expired')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
alter table public.job_payment_holds enable row level security;
-- Homeowner and booked company can see whether payment is secured (written by the server only)
create policy "Job parties see the payment hold" on public.job_payment_holds
  for select using (public.job_role(job_id) in ('homeowner', 'company'));

-- Tips are charged separately at approval (100% to the crew)
alter table public.payments add column tip_payment_intent_id text unique;
