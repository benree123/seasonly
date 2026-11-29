-- 009: Messages sent from the Contact us page (read in the admin page)
create table public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles(id) on delete set null,
  name       text not null check (char_length(name) <= 100),
  email      text not null check (char_length(email) <= 200),
  topic      text not null,
  message    text not null check (char_length(message) <= 3000),
  handled    boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security; -- server only
