-- 006: Monthly subscription plans (Summer / Winter / Both) for homeowners and companies.
-- Stripe is the source of truth; our server copies the status here with the admin (secret) key.

create table public.subscriptions (
  user_id                uuid primary key references public.profiles(id) on delete cascade,
  audience               text not null check (audience in ('homeowner', 'company')),
  plan                   text not null check (plan in ('summer', 'winter', 'both')),
  status                 text not null,  -- Stripe status: active, trialing, past_due, canceled, ...
  stripe_subscription_id text not null unique,
  current_period_end     timestamptz,
  cancel_at_period_end   boolean not null default false,
  updated_at             timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
create policy "Users see their own subscription" on public.subscriptions
  for select using (user_id = (select auth.uid()));
-- No insert/update/delete policies: only the server (secret key) writes here.
revoke insert, update, delete on public.subscriptions from anon, authenticated;

-- Does this user have a paid plan that covers this season right now?
create or replace function public.plan_covers(p_user uuid, p_season text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user
      and s.status in ('active', 'trialing')
      and (s.plan = 'both' or s.plan = p_season)
      and (s.current_period_end is null or s.current_period_end > now())
  );
$$;

-- Which companies are Seasonly Pro for a season (used for the Pro badge and matching boost)
create or replace function public.pro_company_ids(p_season text)
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select c.id from public.companies c where public.plan_covers(c.owner_id, p_season);
$$;

revoke execute on function public.plan_covers(uuid, text) from public, anon, authenticated;
grant execute on function public.pro_company_ids(text) to anon, authenticated;

-- Member savings are recorded on each payment / invoice
alter table public.payments add column member_credit_cents int not null default 0 check (member_credit_cents >= 0);
