-- Stage 9 — Visitor Engagement & Growth (additive, backward-compatible)
-- Raises comparison limit to 4, links enquiries to signed-in users for history,
-- introduces lightweight property engagement event recording for analytics,
-- and supports personalised discovery signals based on real activity.

-- ---------------------------------------------------------------------------
-- 1. Comparison limit: 3 → 4
-- ---------------------------------------------------------------------------
alter table public.comparison_items
  drop constraint if exists comparison_items_position_check;

alter table public.comparison_items
  add constraint comparison_items_position_check
  check (position between 1 and 4);

comment on constraint comparison_items_position_check on public.comparison_items is
  'Visitors may compare up to four properties (Stage 9).';

-- ---------------------------------------------------------------------------
-- 2. Enquiry history for signed-in visitors
-- ---------------------------------------------------------------------------
alter table public.property_enquiries
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists property_enquiries_user_idx
  on public.property_enquiries (user_id, created_at desc)
  where user_id is not null;

comment on column public.property_enquiries.user_id is
  'Optional link to the signed-in visitor who submitted the enquiry (Stage 9). Null for anonymous submissions.';

-- Allow authenticated users to read their own past enquiries
drop policy if exists "Visitors read own enquiries" on public.property_enquiries;
create policy "Visitors read own enquiries"
  on public.property_enquiries
  for select
  to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 3. Update public enquiry submission to capture user_id when present
-- ---------------------------------------------------------------------------
create or replace function public.submit_public_property_contact(
  p_slug text,
  p_sender_name text,
  p_sender_contact text,
  p_message text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_id uuid;
  v_contact text := trim(coalesce(p_sender_contact, ''));
  v_name text := trim(coalesce(p_sender_name, ''));
  v_message text := trim(coalesce(p_message, ''));
begin
  if length(v_name) < 2 or length(v_name) > 120 then
    raise exception 'Name is required';
  end if;
  if length(v_contact) < 5 or length(v_contact) > 180 then
    raise exception 'Contact is required';
  end if;
  if length(v_message) < 10 or length(v_message) > 3000 then
    raise exception 'Message is required';
  end if;

  select id into target_id
  from public.properties
  where slug = trim(p_slug)
    and approval_status = 'approved'
    and is_active
  limit 1;

  if target_id is null then
    return false;
  end if;

  -- Basic rate limit: same contact + property within 1 hour
  if (select count(*) from public.property_enquiries
      where property_id = target_id
        and sender_contact = v_contact
        and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many enquiries in a short period';
  end if;

  insert into public.property_enquiries (
    property_id,
    sender_name,
    sender_contact,
    message,
    user_id
  ) values (
    target_id,
    v_name,
    v_contact,
    v_message,
    auth.uid()  -- null when anonymous
  );

  return true;
end;
$$;

revoke all on function public.submit_public_property_contact(text, text, text, text) from public;
grant execute on function public.submit_public_property_contact(text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Property engagement events (views, saves, comparisons, contacts, shares)
-- ---------------------------------------------------------------------------
create table if not exists public.property_engagement_events (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  event_type text not null
    check (event_type in (
      'view', 'save', 'unsave', 'compare', 'uncompare',
      'enquiry', 'whatsapp_click', 'phone_click', 'share', 'copy_link'
    )),
  user_id uuid references auth.users(id) on delete set null,
  client_hash text check (client_hash is null or length(client_hash) between 8 and 128),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists property_engagement_events_property_created_idx
  on public.property_engagement_events (property_id, created_at desc);

create index if not exists property_engagement_events_type_created_idx
  on public.property_engagement_events (event_type, created_at desc);

create index if not exists property_engagement_events_user_idx
  on public.property_engagement_events (user_id, created_at desc)
  where user_id is not null;

comment on table public.property_engagement_events is
  'Lightweight, append-only engagement signals for Stage 9 analytics and personalised discovery. Does not store PII beyond optional user_id.';

alter table public.property_engagement_events enable row level security;

revoke all on public.property_engagement_events from anon, authenticated;
grant select, insert on public.property_engagement_events to authenticated;
grant all on public.property_engagement_events to service_role;

-- Providers can read engagement for their own properties
create policy "Providers read own property engagement"
  on public.property_engagement_events
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.properties p
      join public.provider_memberships pm on pm.organisation_id = p.organisation_id
      where p.id = property_id
        and pm.user_id = auth.uid()
        and pm.status = 'active'
    )
  );

-- Administrators can read all
create policy "Administrators read engagement events"
  on public.property_engagement_events
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles pr
      where pr.id = auth.uid() and pr.role = 'administrator' and pr.status = 'active'
    )
  );

-- ---------------------------------------------------------------------------
-- 5. Secure function to record engagement (rate-limited, only approved properties)
-- ---------------------------------------------------------------------------
create or replace function public.record_property_engagement(
  p_property_id uuid,
  p_event_type text,
  p_client_hash text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_type text := lower(trim(coalesce(p_event_type, '')));
begin
  if v_type not in (
    'view', 'save', 'unsave', 'compare', 'uncompare',
    'enquiry', 'whatsapp_click', 'phone_click', 'share', 'copy_link'
  ) then
    return false;
  end if;

  if not exists (
    select 1 from public.properties
    where id = p_property_id
      and approval_status = 'approved'
      and is_active
  ) then
    return false;
  end if;

  -- Light per-user / per-hash rate limit for high-frequency events
  if v_type in ('view', 'whatsapp_click', 'phone_click', 'share', 'copy_link') then
    if auth.uid() is not null then
      if (select count(*) from public.property_engagement_events
          where property_id = p_property_id
            and event_type = v_type
            and user_id = auth.uid()
            and created_at > now() - interval '30 seconds') >= 3 then
        return true; -- swallow duplicates quietly
      end if;
    elsif p_client_hash is not null then
      if (select count(*) from public.property_engagement_events
          where property_id = p_property_id
            and event_type = v_type
            and client_hash = p_client_hash
            and created_at > now() - interval '30 seconds') >= 3 then
        return true;
      end if;
    end if;
  end if;

  insert into public.property_engagement_events (
    property_id, event_type, user_id, client_hash, metadata
  ) values (
    p_property_id,
    v_type,
    auth.uid(),
    nullif(trim(coalesce(p_client_hash, '')), ''),
    coalesce(p_metadata, '{}'::jsonb)
  );

  return true;
end;
$$;

revoke all on function public.record_property_engagement(uuid, text, text, jsonb) from public;
grant execute on function public.record_property_engagement(uuid, text, text, jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Popular / recently active properties helper (real counts only)
-- ---------------------------------------------------------------------------
create or replace view public.property_engagement_summary
with (security_barrier = true)
as
select
  p.id as property_id,
  p.slug,
  p.name,
  p.category,
  count(*) filter (where e.event_type = 'view' and e.created_at > now() - interval '30 days') as views_30d,
  count(*) filter (where e.event_type = 'save' and e.created_at > now() - interval '30 days') as saves_30d,
  count(*) filter (where e.event_type = 'enquiry' and e.created_at > now() - interval '30 days') as enquiries_30d,
  count(*) filter (where e.event_type in ('whatsapp_click', 'phone_click') and e.created_at > now() - interval '30 days') as contact_clicks_30d,
  count(*) filter (where e.event_type in ('share', 'copy_link') and e.created_at > now() - interval '30 days') as shares_30d,
  max(e.created_at) as last_engagement_at
from public.properties p
left join public.property_engagement_events e on e.property_id = p.id
where p.approval_status = 'approved' and p.is_active
group by p.id, p.slug, p.name, p.category;

grant select on public.property_engagement_summary to authenticated;

comment on view public.property_engagement_summary is
  'Aggregated real engagement counts for personalised discovery and provider analytics (Stage 9).';
