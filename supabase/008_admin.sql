-- 008: Admin tools: verification notes, dispute decisions, audit log.

-- Why a company's documents were rejected (shown to the company)
alter table public.companies add column verification_note text check (char_length(verification_note) <= 500);

-- Seasonly's decision when the team steps into a dispute (shown to both sides)
alter table public.disputes add column admin_note text check (char_length(admin_note) <= 1000);

-- Every admin action is recorded (server-only, no policies)
create table public.admin_actions (
  id          bigint generated always as identity primary key,
  admin_email text not null,
  action      text not null,
  target_type text not null,
  target_id   text not null,
  note        text,
  created_at  timestamptz not null default now()
);
alter table public.admin_actions enable row level security;
