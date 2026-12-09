-- WP9: reliable outbox claiming and idempotent daily subscription reminders.

alter table public.email_outbox
  add column if not exists dedupe_key text,
  add column if not exists locked_at timestamptz;

alter table public.email_outbox
  drop constraint if exists email_outbox_status_check;
alter table public.email_outbox
  add constraint email_outbox_status_check
  check (status in ('pending', 'processing', 'sent', 'failed'));

create unique index if not exists email_outbox_dedupe_key_idx
  on public.email_outbox (dedupe_key)
  where dedupe_key is not null;
create index if not exists email_outbox_processing_idx
  on public.email_outbox (locked_at)
  where status = 'processing';

-- Claim in one SQL statement. SKIP LOCKED prevents concurrent workers from
-- claiming the same row. Attempts increment as part of that atomic claim.
create or replace function public.claim_email_outbox(p_limit integer default 50)
returns setof public.email_outbox
language sql
security definer
set search_path = public
as $$
  with stale_processing as (
    update public.email_outbox
       set status = case when attempts >= 5 then 'failed' else 'pending' end,
           locked_at = null,
           last_error = case when attempts >= 5 then coalesce(last_error, 'Worker lease expired after maximum attempts.') else last_error end
     where status = 'processing'
       and locked_at < now() - interval '15 minutes'
    returning id
  ), candidates as (
    select id
      from public.email_outbox
     where status = 'pending'
       and attempts < 5
     order by created_at asc, id asc
     for update skip locked
     limit greatest(1, least(coalesce(p_limit, 50), 50))
  ), claimed as (
    update public.email_outbox e
       set status = 'processing',
           attempts = e.attempts + 1,
           locked_at = now()
      from candidates c
     where e.id = c.id
    returning e.*
  )
  select * from claimed order by created_at asc, id asc;
$$;

revoke execute on function public.claim_email_outbox(integer) from public, anon, authenticated;
grant execute on function public.claim_email_outbox(integer) to service_role;

-- Queue reminders in the database so date selection and deduplication happen
-- transactionally. A repeated daily invocation cannot insert a second notice.
create or replace function public.queue_daily_subscription_emails()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trial_count integer := 0;
  v_early_count integer := 0;
  v_trial_day_start timestamptz := date_trunc('day', now() + interval '3 days');
  v_early_day_start timestamptz := date_trunc('day', now() + interval '30 days');
begin
  insert into public.email_outbox (to_email, template, payload, dedupe_key)
  select p.email,
         'trial_ending',
         jsonb_build_object(
           'subscription_id', s.id,
           'name', coalesce(nullif(p.full_name, ''), 'there'),
           'trial_ends_at', s.trial_ends_at
         ),
         'trial_ending:' || s.id::text
    from public.subscriptions s
    join public.profiles p on p.id = s.provider_id
   where s.status = 'trialing'
     and p.status = 'active'
     and s.trial_ends_at >= v_trial_day_start
     and s.trial_ends_at < v_trial_day_start + interval '1 day'
  on conflict (dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics v_trial_count = row_count;

  insert into public.email_outbox (to_email, template, payload, dedupe_key)
  select p.email,
         'early_bird_ending',
         jsonb_build_object(
           'subscription_id', s.id,
           'name', coalesce(nullif(p.full_name, ''), 'there'),
           'early_bird_ends_at', s.early_bird_ends_at
         ),
         'early_bird_ending:' || s.id::text
    from public.subscriptions s
    join public.profiles p on p.id = s.provider_id
   where s.status = 'active'
     and s.is_early_bird = true
     and s.early_bird_ends_at is not null
     and p.status = 'active'
     and s.early_bird_ends_at >= v_early_day_start
     and s.early_bird_ends_at < v_early_day_start + interval '1 day'
  on conflict (dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics v_early_count = row_count;

  return jsonb_build_object(
    'trial_ending_queued', v_trial_count,
    'early_bird_ending_queued', v_early_count
  );
end;
$$;

revoke execute on function public.queue_daily_subscription_emails() from public, anon, authenticated;
grant execute on function public.queue_daily_subscription_emails() to service_role;
