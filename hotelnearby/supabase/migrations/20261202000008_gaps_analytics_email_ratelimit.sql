-- Hotelnearby / 008 / Pieces the first plan needed but did not include
--   1. listing_events + provider_event_counts()  (the Featured plan promises analytics)
--   2. rate_limits + rate_limit_hit()            (one shared limiter for enquiry, contact, chatbot and AI routes)
--   3. email_outbox + new-enquiry trigger        (reliable email notifications)
--   4. public_site_settings()                    (contact details and social links for the public footer and pages)

-- ---------------------------------------------------------------- 1. analytics events
create type public.listing_event_type as enum ('view', 'call', 'whatsapp', 'share');

create table public.listing_events (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.listings (id) on delete cascade,
  event_type  public.listing_event_type not null,
  visitor_key text not null,   -- daily-rotating hash made by the server. Never a raw IP address.
  created_at  timestamptz not null default now()
);

create index listing_events_listing_idx on public.listing_events (listing_id, created_at desc);
create index listing_events_created_idx on public.listing_events (created_at);

alter table public.listing_events enable row level security;

create policy "listing_events: admins read"
  on public.listing_events for select to authenticated
  using (public.is_admin());
-- Inserts come only from the server (service role). Providers read through provider_event_counts() below,
-- which checks that their plan includes analytics.

-- Totals per listing and event type for the signed-in provider (admins see everything).
create or replace function public.provider_event_counts(p_days integer default 30)
returns table (listing_id uuid, event_type public.listing_event_type, total bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Please sign in first.' using errcode = '28000';
  end if;

  if not public.is_admin()
     and not coalesce((public.current_plan(auth.uid())).has_analytics, false) then
    raise exception 'Analytics are part of the Featured plan.';
  end if;

  return query
    select e.listing_id, e.event_type, count(*)::bigint
    from public.listing_events e
    join public.listings l on l.id = e.listing_id
    where e.created_at >= now() - make_interval(days => greatest(least(p_days, 365), 1))
      and (public.is_admin() or l.provider_id = auth.uid())
    group by e.listing_id, e.event_type;
end;
$$;

revoke execute on function public.provider_event_counts(integer) from public, anon;
grant execute on function public.provider_event_counts(integer) to authenticated;

-- ---------------------------------------------------------------- 2. rate limiting
create table public.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (key, window_start)
);

alter table public.rate_limits enable row level security;   -- no policies: service role only

-- Counts one hit and returns TRUE while the caller is still under the limit.
-- Example: rate_limit_hit('enquiry:' || ip_hash, 3600, 5) allows 5 enquiries per hour.
create or replace function public.rate_limit_hit(p_key text, p_window_seconds integer, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window timestamptz;
  v_hits   integer;
begin
  if p_window_seconds is null or p_window_seconds <= 0 or p_max is null or p_max <= 0 then
    raise exception 'Invalid rate limit settings.';
  end if;

  v_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;

  return v_hits <= p_max;
end;
$$;

create or replace function public.prune_rate_limits()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  delete from public.rate_limits where window_start < now() - interval '2 days';
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.prune_rate_limits() from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;
grant execute on function public.prune_rate_limits() to service_role;
grant execute on function public.expire_subscriptions() to service_role;

-- ---------------------------------------------------------------- 3. email outbox
create table public.email_outbox (
  id         uuid primary key default gen_random_uuid(),
  to_email   text not null,
  template   text not null,   -- new_enquiry, welcome, trial_ending, payment_failed, early_bird_ending, listing_approved, listing_rejected
  payload    jsonb not null default '{}'::jsonb,
  status     text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts   smallint not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at    timestamptz
);

create index email_outbox_pending_idx on public.email_outbox (created_at) where status = 'pending';

alter table public.email_outbox enable row level security;

create policy "email_outbox: admins read"
  on public.email_outbox for select to authenticated
  using (public.is_admin());

-- Every new enquiry queues an email to the provider. A worker (WP9) sends it.
create or replace function public.enquiry_to_outbox()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.email_outbox (to_email, template, payload)
  select p.email, 'new_enquiry', jsonb_build_object('enquiry_id', new.id, 'listing_id', new.listing_id)
  from public.profiles p
  where p.id = new.provider_id and p.status = 'active';
  return new;
end;
$$;

create trigger enquiries_to_outbox
  after insert on public.enquiries
  for each row execute function public.enquiry_to_outbox();

-- ---------------------------------------------------------------- 4. public site settings
insert into public.app_settings (key, value) values
  ('site_contact', '{"phone": "", "whatsapp": "", "email": "", "address": ""}'::jsonb),
  ('social_links', '{}'::jsonb)
on conflict (key) do nothing;

-- Only these two keys are ever exposed to visitors. Everything else in app_settings stays admin-only.
create or replace function public.public_site_settings()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
  from public.app_settings
  where key in ('site_contact', 'social_links');
$$;

grant execute on function public.public_site_settings() to anon, authenticated;

-- ---------------------------------------------------------------- grants
revoke all on public.listing_events, public.rate_limits, public.email_outbox from anon, authenticated;
grant select on public.listing_events, public.email_outbox to authenticated;
