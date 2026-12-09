-- WP10: Paystack checkout, webhook processing, subscription transitions and audit fields.

alter table public.subscriptions
  add column if not exists early_bird_confirmation_due_at timestamptz,
  add column if not exists early_bird_confirmation_email_sent_at timestamptz;

alter table public.subscription_secrets
  add column if not exists authorization_code text,
  add column if not exists authorization_reusable boolean not null default false;

alter table public.payments
  add column if not exists paystack_transaction_id bigint,
  add column if not exists flagged_reason text,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

create unique index if not exists payments_paystack_transaction_id_idx
  on public.payments (paystack_transaction_id)
  where paystack_transaction_id is not null;

create table if not exists public.payment_attempts (
  reference text primary key,
  provider_id uuid not null references public.providers(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  plan_code text not null,
  expected_amount_kobo integer not null check (expected_amount_kobo > 0),
  is_early_bird boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'success', 'failed', 'flagged')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists payment_attempts_provider_idx on public.payment_attempts(provider_id, created_at desc);

alter table public.webhook_events
  add column if not exists status text not null default 'pending',
  add column if not exists attempts smallint not null default 0,
  add column if not exists locked_at timestamptz;

alter table public.webhook_events
  drop constraint if exists webhook_events_status_check;
alter table public.webhook_events
  add constraint webhook_events_status_check check (status in ('pending', 'processing', 'processed', 'failed'));
update public.webhook_events set status = 'processed' where processed_at is not null;
create index if not exists webhook_events_pending_idx on public.webhook_events(received_at)
  where status = 'pending';
create index if not exists webhook_events_processing_idx on public.webhook_events(locked_at)
  where status = 'processing';

-- Scheduled plan changes use Paystack's documented subscription start_date. The current
-- subscription remains the source of access until the new subscription's first charge succeeds.
create table if not exists public.subscription_transitions (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  old_subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  new_plan_id uuid not null references public.plans(id),
  new_plan_code text not null,
  is_early_bird boolean not null default false,
  new_subscription_code text not null unique,
  new_customer_code text,
  new_email_token text not null,
  new_authorization_code text,
  effective_at timestamptz not null,
  transition_type text not null check (transition_type in ('upgrade', 'downgrade', 'early_bird_expiry')),
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'failed')),
  last_error text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create unique index if not exists subscription_transitions_one_scheduled_idx
  on public.subscription_transitions(old_subscription_id)
  where status = 'scheduled';
create index if not exists subscription_transitions_due_idx
  on public.subscription_transitions(effective_at)
  where status = 'scheduled';

alter table public.payment_attempts enable row level security;
alter table public.subscription_transitions enable row level security;
-- No client policies: payment attempts and subscription tokens are server-only.
revoke all on public.payment_attempts, public.subscription_transitions from anon, authenticated;
grant all on public.payment_attempts, public.subscription_transitions to service_role;
grant all on public.webhook_events to service_role;

-- Atomic claim with SKIP LOCKED. Failed processing returns to pending for a later cron sweep;
-- a duplicate Paystack delivery never creates a second webhook_events row.
create or replace function public.claim_paystack_webhook_events(p_limit integer default 25)
returns setof public.webhook_events
language sql
security definer
set search_path = public
as $$
  with stale as (
    update public.webhook_events
       set status = case when attempts >= 5 then 'failed' else 'pending' end,
           locked_at = null,
           error = case when attempts >= 5 then coalesce(error, 'Webhook worker lease expired after maximum attempts.') else error end
     where status = 'processing'
       and locked_at < now() - interval '10 minutes'
    returning id
  ), candidates as (
    select id
      from public.webhook_events
     where status = 'pending' and attempts < 5
     order by received_at asc, id asc
     for update skip locked
     limit greatest(1, least(coalesce(p_limit, 25), 50))
  ), claimed as (
    update public.webhook_events e
       set status = 'processing', attempts = e.attempts + 1, locked_at = now(), error = null
      from candidates c
     where e.id = c.id
    returning e.*
  )
  select * from claimed order by received_at asc, id asc;
$$;
revoke execute on function public.claim_paystack_webhook_events(integer) from public, anon, authenticated;
grant execute on function public.claim_paystack_webhook_events(integer) to service_role;

create or replace function public.claim_paystack_webhook_event(p_id uuid)
returns setof public.webhook_events
language sql
security definer
set search_path = public
as $$
  update public.webhook_events
     set status = 'processing', attempts = attempts + 1, locked_at = now(), error = null
   where id = p_id and status = 'pending' and attempts < 5
  returning *;
$$;
revoke execute on function public.claim_paystack_webhook_event(uuid) from public, anon, authenticated;
grant execute on function public.claim_paystack_webhook_event(uuid) to service_role;
