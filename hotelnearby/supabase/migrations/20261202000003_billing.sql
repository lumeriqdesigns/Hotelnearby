-- Hotelnearby / 003 / Plans, subscriptions, trial, payments (Paystack)
-- Money is stored in kobo (integer). 5,000 naira = 500000 kobo, the same unit Paystack uses.

-- ---------------------------------------------------------------- plans
create table public.plans (
  id                            uuid primary key default gen_random_uuid(),
  slug                          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name                          text not null,
  tagline                       text,
  regular_price_kobo            integer not null check (regular_price_kobo >= 0),
  early_bird_price_kobo         integer not null check (early_bird_price_kobo >= 0),
  paystack_plan_code            text,   -- Paystack plan at the regular price
  paystack_early_bird_plan_code text,   -- Paystack plan at the early-bird price
  listing_limit                 integer not null check (listing_limit > 0),
  photo_limit                   integer not null check (photo_limit > 0),
  ai_monthly_quota              integer not null default 0 check (ai_monthly_quota >= 0),
  priority_rank                 smallint not null default 0,
  featured_slots                boolean not null default false,
  has_analytics                 boolean not null default false,
  features                      text[] not null default '{}',
  is_active                     boolean not null default true,
  sort_order                    smallint not null default 0,
  created_at                    timestamptz not null default now(),
  updated_at                    timestamptz not null default now()
);

create trigger plans_updated_at
  before update on public.plans
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- app settings (admin only)
create table public.app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

create trigger app_settings_updated_at
  before update on public.app_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- subscriptions
create table public.subscriptions (
  id                         uuid primary key default gen_random_uuid(),
  provider_id                uuid not null references public.profiles (id) on delete cascade,
  plan_id                    uuid not null references public.plans (id),
  status                     public.subscription_status not null,
  trial_started_at           timestamptz,
  trial_ends_at              timestamptz,
  is_early_bird              boolean not null default false,
  early_bird_ends_at         timestamptz,   -- first paid charge + 1 year (set by trigger)
  first_paid_at              timestamptz,
  current_period_start       timestamptz,
  current_period_end         timestamptz,
  cancel_at_period_end       boolean not null default false,
  paystack_subscription_code text unique,
  paystack_customer_code     text,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  constraint trial_needs_end_date check (status <> 'trialing' or trial_ends_at is not null)
);

-- A provider can only have one live subscription at a time. History rows (cancelled/expired) are kept.
create unique index subscriptions_one_live_per_provider
  on public.subscriptions (provider_id)
  where status in ('trialing', 'active', 'past_due');

create index subscriptions_provider_idx on public.subscriptions (provider_id);

-- Paystack email token (needed to cancel a subscription through their API). Server-only, no client access.
create table public.subscription_secrets (
  subscription_id uuid primary key references public.subscriptions (id) on delete cascade,
  email_token     text not null
);

create or replace function public.subscriptions_before_write()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Early-bird year starts at the first paid charge, not at signup or trial start.
  if new.is_early_bird and new.first_paid_at is not null and new.early_bird_ends_at is null then
    new.early_bird_ends_at := new.first_paid_at + interval '1 year';
  end if;
  return new;
end;
$$;

create trigger subscriptions_before_write
  before insert or update on public.subscriptions
  for each row execute function public.subscriptions_before_write();

create trigger subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- access helpers
-- Does this subscription row currently give the provider access?
--   trialing  -> until trial_ends_at
--   active    -> until the paid period ends
--   past_due  -> 5-day grace after the period end
--   cancelled -> until the period they already paid for ends
create or replace function public.subscription_has_access(s public.subscriptions)
returns boolean
language sql
stable
as $$
  select coalesce(
    case s.status
      when 'trialing'  then s.trial_ends_at > now()
      when 'active'    then s.current_period_end is null or s.current_period_end > now()
      when 'past_due'  then s.current_period_end is not null and s.current_period_end + interval '5 days' > now()
      when 'cancelled' then s.current_period_end is not null and s.current_period_end > now()
      else false
    end,
    false
  );
$$;

-- The plan that currently applies to a provider (highest ranked if somehow several), or NULL.
create or replace function public.current_plan(p_provider uuid)
returns public.plans
language sql
stable
security definer
set search_path = public
as $$
  select p.*
  from public.subscriptions s
  join public.plans p on p.id = s.plan_id
  where s.provider_id = p_provider
    and public.subscription_has_access(s)
  order by p.priority_rank desc, p.regular_price_kobo desc
  limit 1;
$$;

-- Used by public RLS policies: listings only show while the provider has access.
create or replace function public.provider_has_active_access(p_provider uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.subscriptions s
    where s.provider_id = p_provider
      and public.subscription_has_access(s)
  );
$$;

revoke execute on function public.current_plan(uuid) from public, anon, authenticated;

-- Is the early-bird offer still open? (setting is open AND provider cap not reached)
create or replace function public.early_bird_available()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select coalesce((s.value ->> 'open')::boolean, false)
       and (select count(*) from public.subscriptions where is_early_bird)
           < coalesce((s.value ->> 'max_providers')::int, 0)
    from public.app_settings s
    where s.key = 'early_bird'
  ), false);
$$;

-- Moves subscriptions whose access has ended to 'expired'. Schedule it hourly or daily
-- (pg_cron or a Supabase scheduled function that uses the service-role key).
create or replace function public.expire_subscriptions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  with expired as (
    update public.subscriptions s
       set status = 'expired'
     where s.status in ('trialing', 'active', 'past_due', 'cancelled')
       and not public.subscription_has_access(s)
    returning 1
  )
  select count(*) into n from expired;
  return n;
end;
$$;

revoke execute on function public.expire_subscriptions() from public, anon, authenticated;

-- ---------------------------------------------------------------- once-only free trial
-- Claims survive account deletion, so a trial can't be reset by deleting and re-registering.
create table public.trial_claims (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid references auth.users (id) on delete set null,
  email_normalized text not null unique,
  phone_normalized text not null unique,
  claimed_at       timestamptz not null default now()
);

create or replace function public.start_free_trial(p_plan_slug text)
returns public.subscriptions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_profile public.profiles;
  v_plan    public.plans;
  v_sub     public.subscriptions;
  v_email   text;
begin
  if v_uid is null then
    raise exception 'Please sign in first.' using errcode = '28000';
  end if;

  select * into v_profile from public.profiles where id = v_uid and status = 'active';
  if not found then
    raise exception 'This account is not active.';
  end if;
  if v_profile.role <> 'provider' then
    raise exception 'Only hotel providers can start a free trial.';
  end if;
  if v_profile.terms_accepted_at is null then
    raise exception 'Accept the Terms and Privacy Policy before starting a trial.';
  end if;
  if v_profile.phone is null then
    raise exception 'Add your phone number to your profile before starting a trial.';
  end if;

  select * into v_plan from public.plans where slug = p_plan_slug and is_active;
  if not found then
    raise exception 'That plan is not available.';
  end if;

  if exists (
    select 1 from public.subscriptions
    where provider_id = v_uid and status in ('trialing', 'active', 'past_due')
  ) then
    raise exception 'You already have an active trial or subscription.';
  end if;

  -- Normalise the email: lowercase, and drop "+tag" so name+1@gmail.com counts as name@gmail.com.
  v_email := regexp_replace(lower(trim(v_profile.email)), '\+[^@]*@', '@');

  begin
    insert into public.trial_claims (user_id, email_normalized, phone_normalized)
    values (v_uid, v_email, v_profile.phone);
  exception when unique_violation then
    raise exception 'The free trial can only be used once per person. Choose a plan to continue.';
  end;

  insert into public.subscriptions (provider_id, plan_id, status, trial_started_at, trial_ends_at)
  values (v_uid, v_plan.id, 'trialing', now(), now() + interval '14 days')
  returning * into v_sub;

  return v_sub;
end;
$$;

revoke execute on function public.start_free_trial(text) from public, anon;
grant execute on function public.start_free_trial(text) to authenticated;

-- ---------------------------------------------------------------- payments + webhook log
create table public.payments (
  id                 uuid primary key default gen_random_uuid(),
  provider_id        uuid not null references public.profiles (id) on delete cascade,
  subscription_id    uuid references public.subscriptions (id) on delete set null,
  paystack_reference text not null unique,
  amount_kobo        integer not null check (amount_kobo >= 0),
  currency           text not null default 'NGN',
  status             public.payment_status not null default 'pending',
  paid_at            timestamptz,
  created_at         timestamptz not null default now()
);

create index payments_provider_idx on public.payments (provider_id, created_at desc);

-- Raw Paystack events. dedupe_key makes webhook handling idempotent (Paystack can send an event twice).
create table public.webhook_events (
  id           uuid primary key default gen_random_uuid(),
  provider     text not null default 'paystack',
  event        text not null,
  dedupe_key   text not null unique,
  payload      jsonb not null,
  received_at  timestamptz not null default now(),
  processed_at timestamptz,
  error        text
);

-- ---------------------------------------------------------------- Row Level Security
alter table public.plans                enable row level security;
alter table public.app_settings         enable row level security;
alter table public.subscriptions        enable row level security;
alter table public.subscription_secrets enable row level security;
alter table public.trial_claims         enable row level security;
alter table public.payments             enable row level security;
alter table public.webhook_events       enable row level security;

create policy "plans: public read active"
  on public.plans for select to anon, authenticated
  using (is_active);

create policy "plans: admins manage"
  on public.plans for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "settings: admins manage"
  on public.app_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "subscriptions: read own"
  on public.subscriptions for select to authenticated
  using (provider_id = (select auth.uid()));

create policy "subscriptions: admins read"
  on public.subscriptions for select to authenticated
  using (public.is_admin());

create policy "payments: read own"
  on public.payments for select to authenticated
  using (provider_id = (select auth.uid()));

create policy "payments: admins read"
  on public.payments for select to authenticated
  using (public.is_admin());

create policy "webhook_events: admins read"
  on public.webhook_events for select to authenticated
  using (public.is_admin());

-- subscription_secrets and trial_claims have no policies: only server code (service role) and the
-- SECURITY DEFINER functions above can touch them. Subscriptions, payments and webhook_events are
-- written only by the service role (Paystack webhook) or start_free_trial().

revoke all on public.plans, public.app_settings, public.subscriptions, public.subscription_secrets,
              public.trial_claims, public.payments, public.webhook_events
  from anon, authenticated;

grant select on public.plans to anon, authenticated;
grant insert, update, delete on public.plans to authenticated;
grant select, insert, update, delete on public.app_settings to authenticated;
grant select on public.subscriptions, public.payments, public.webhook_events to authenticated;
