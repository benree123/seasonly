-- =========================================================
-- SEASONLY MIGRATION 004: payments, payouts, invoices (Stripe Connect)
-- Payment records are written only by the server (with the secret key),
-- so users can read their own billing data but never change it.
-- =========================================================

-- ---------- Company tax details (for GST/HST on invoices) ----------
alter table public.companies
  add column province text not null default 'ON'
    check (province in ('AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT')),
  add column gst_hst_number text check (char_length(gst_hst_number) <= 20);

-- ---------- Homeowners' Stripe customer + saved card ----------
create table public.stripe_customers (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  customer_id        text not null unique,
  has_payment_method boolean not null default false,
  card_brand         text,
  card_last4         text,
  updated_at         timestamptz not null default now()
);
alter table public.stripe_customers enable row level security;
create policy "Users see their own billing profile" on public.stripe_customers
  for select using (user_id = (select auth.uid()));

-- ---------- Companies' Stripe payout accounts ----------
create table public.payout_accounts (
  company_id        uuid primary key references public.companies(id) on delete cascade,
  account_id        text not null unique,
  charges_enabled   boolean not null default false,
  payouts_enabled   boolean not null default false,
  details_submitted boolean not null default false,
  updated_at        timestamptz not null default now()
);
alter table public.payout_accounts enable row level security;
create policy "Companies see their own payout account" on public.payout_accounts
  for select using (exists (select 1 from public.companies c where c.id = company_id and c.owner_id = (select auth.uid())));

-- ---------- Payments (one per job) = invoice/receipt records ----------
create sequence public.invoice_number_seq start 1001;

create table public.payments (
  id                       uuid primary key default gen_random_uuid(),
  invoice_number           bigint not null unique default nextval('public.invoice_number_seq'),
  job_id                   uuid not null unique references public.job_requests(id) on delete restrict,
  homeowner_id             uuid references public.profiles(id) on delete set null,
  company_id               uuid references public.companies(id) on delete set null,
  currency                 text not null default 'cad',
  subtotal_cents           int not null check (subtotal_cents >= 0),
  tax_cents                int not null default 0 check (tax_cents >= 0),
  tax_label                text,
  tip_cents                int not null default 0 check (tip_cents >= 0),
  total_cents              int not null check (total_cents >= 0),
  platform_fee_cents       int not null check (platform_fee_cents >= 0),
  company_payout_cents     int not null check (company_payout_cents >= 0),
  refunded_cents           int not null default 0 check (refunded_cents >= 0),
  status                   text not null default 'succeeded' check (status in ('succeeded', 'partially_refunded', 'refunded')),
  stripe_payment_intent_id text unique,
  paid_at                  timestamptz not null default now()
);
create index on public.payments (homeowner_id, paid_at desc);
create index on public.payments (company_id, paid_at desc);
alter table public.payments enable row level security;
create policy "Homeowners see their payments" on public.payments
  for select using (homeowner_id = (select auth.uid()));
create policy "Companies see payments for their jobs" on public.payments
  for select using (exists (select 1 from public.companies c where c.id = company_id and c.owner_id = (select auth.uid())));

-- Only the server (secret key) may write billing data
revoke insert, update, delete on public.stripe_customers, public.payout_accounts, public.payments from anon, authenticated;

-- ---------- Readiness helpers ----------
create function public.homeowner_has_card(p_user uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.stripe_customers where user_id = p_user and has_payment_method);
$$;

create function public.company_can_get_paid(p_company uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.payout_accounts where company_id = p_company and charges_enabled);
$$;

-- ---------- Accepting a quote now needs a card on file and a company that can be paid ----------
create or replace function public.accept_response(p_response_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_job_id uuid;
  v_company uuid;
begin
  select r.job_id, r.company_id into v_job_id, v_company
  from public.job_responses r
  join public.job_requests j on j.id = r.job_id
  where r.id = p_response_id
    and r.status = 'pending'
    and j.status = 'open'
    and j.homeowner_id = auth.uid();

  if v_job_id is null then
    raise exception 'This quote can no longer be accepted.';
  end if;
  if not public.homeowner_has_card(auth.uid()) then
    raise exception 'Please add a payment card first. You''re only charged after the job is done.';
  end if;
  if not public.company_can_get_paid(v_company) then
    raise exception 'This company hasn''t finished setting up payments yet. Please choose another quote.';
  end if;

  update public.job_responses
     set status = case when id = p_response_id then 'accepted' else 'declined' end
   where job_id = v_job_id and status = 'pending';

  update public.job_requests
     set status = 'matched', accepted_response_id = p_response_id
   where id = v_job_id;
end;
$$;

create or replace function public.instant_book(p_job_id uuid)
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
  if v_job.id is null or v_job.estimate_low is null or not public.homeowner_has_card(auth.uid()) then
    return null;
  end if;

  select c.* into v_company
  from public.companies c
  where c.instant_book
    and c.accepting_jobs
    and c.verification_status = 'verified'
    and public.company_can_get_paid(c.id)
    and (c.rating_count < 5 or c.rating_avg >= 3.5)
    and v_job.service = any (c.services)
    and v_job.season = any (c.seasons)
    and v_job.location ilike '%' || c.city || '%'
    and (
      select count(*) from public.job_responses r
      where r.company_id = c.id and r.status = 'accepted' and r.created_at > now() - interval '1 day'
    ) < c.max_jobs_per_day
  order by c.rating_avg desc, c.insured desc, c.crew_size desc, c.surge_multiplier asc
  limit 1;

  if v_company.id is null then
    return null;
  end if;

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

-- ---------- Approving a job now requires that it has been paid ----------
create or replace function public.confirm_job(p_job_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_company public.companies;
begin
  if public.job_role(p_job_id) is distinct from 'homeowner' then
    raise exception 'Only the homeowner can approve this job.';
  end if;
  if not exists (select 1 from public.payments where job_id = p_job_id) then
    raise exception 'Please pay for the job to approve it.';
  end if;

  update public.job_requests
     set status = 'confirmed', confirmed_at = now(), crew_lat = null, crew_lng = null
   where id = p_job_id and status = 'completed';
  if not found then
    raise exception 'This job can''t be approved right now.';
  end if;

  select c.* into v_company
  from public.job_requests j
  join public.job_responses r on r.id = j.accepted_response_id
  join public.companies c on c.id = r.company_id
  where j.id = p_job_id;

  update public.companies set jobs_completed = jobs_completed + 1 where id = v_company.id;
  perform public.notify(v_company.owner_id, 'Job approved and paid', 'The homeowner approved and paid for your work.', '/jobs/' || p_job_id);
end;
$$;
