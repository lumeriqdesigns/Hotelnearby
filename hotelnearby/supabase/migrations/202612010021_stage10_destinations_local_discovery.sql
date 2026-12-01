-- Stage 10 — Destinations, Locations & Local Discovery (additive)
-- Completes public discovery helpers for Nigerian destinations, neighbourhoods,
-- and local directory browsing. Does not fabricate listing counts or content.

-- ---------------------------------------------------------------------------
-- 1. Public neighbourhood routes (only when parent city is published and
--    the neighbourhood node is active)
-- ---------------------------------------------------------------------------
create or replace view public.public_neighbourhood_routes
with (security_barrier = true)
as
select
  n.id,
  n.name,
  n.slug,
  n.parent_id as city_id,
  city.name as city_name,
  city.slug as city_slug,
  state.name as state_name,
  state.slug as state_slug,
  coalesce(m.approved_property_count, 0) as city_approved_property_count,
  dp.publication_status as city_publication_status
from public.location_nodes n
join public.location_nodes city on city.id = n.parent_id and city.level = 'city_town' and city.is_active
join public.location_nodes state on state.id = city.parent_id and state.level = 'state' and state.is_active
left join public.destination_profiles dp on dp.location_id = city.id
left join public.destination_quality_metrics m on m.location_id = city.id
where n.level = 'neighbourhood'
  and n.is_active
  and dp.publication_status = 'published';

grant select on public.public_neighbourhood_routes to anon, authenticated;

comment on view public.public_neighbourhood_routes is
  'Active neighbourhoods under published city destinations only (Stage 10).';

-- ---------------------------------------------------------------------------
-- 2. Helper: approved active properties for a city (by location_id or city slug)
-- ---------------------------------------------------------------------------
create or replace function public.list_public_properties_for_location(
  p_location_id uuid default null,
  p_city_slug text default null,
  p_limit integer default 24
)
returns table (
  id uuid,
  name text,
  slug text,
  category text,
  price_amount numeric,
  price_basis text,
  cover_image_url text,
  city_name text,
  neighbourhood_name text,
  bedrooms integer,
  bathrooms integer,
  guest_capacity integer,
  verification_status text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with target as (
    select coalesce(
      p_location_id,
      (select id from public.location_nodes where slug = trim(p_city_slug) and level = 'city_town' and is_active limit 1)
    ) as location_id
  )
  select
    p.id,
    p.name,
    p.slug,
    p.category::text,
    p.price_amount,
    p.price_basis::text,
    p.cover_image_url,
    v.city_name,
    v.neighbourhood_name,
    p.bedrooms,
    p.bathrooms,
    p.guest_capacity,
    p.verification_status::text
  from public.properties p
  join public.public_property_search v on v.id = p.id
  join target t on true
  join public.location_nodes loc on loc.id = p.location_id
  where p.approval_status = 'approved'
    and p.is_active
    and t.location_id is not null
    and (
      p.location_id = t.location_id
      or loc.parent_id = t.location_id
      or exists (
        select 1 from public.location_nodes ancestor
        where ancestor.id = loc.parent_id and ancestor.parent_id = t.location_id
      )
    )
  order by p.updated_at desc nulls last, p.name
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;

revoke all on function public.list_public_properties_for_location(uuid, text, integer) from public;
grant execute on function public.list_public_properties_for_location(uuid, text, integer) to anon, authenticated;

comment on function public.list_public_properties_for_location is
  'Returns approved active properties for a city/town location. Never invents rows.';

-- Ensure featured column exists (additive). Must precede the view that selects it.
alter table public.destination_profiles
  add column if not exists featured boolean not null default false;

-- ---------------------------------------------------------------------------
-- 3. Destination discovery summary (real metrics only)
-- ---------------------------------------------------------------------------
create or replace view public.destination_discovery_summary
with (security_barrier = true)
as
select
  l.id as location_id,
  l.name,
  l.slug,
  state.name as state_name,
  state.slug as state_slug,
  dp.publication_status,
  dp.display_order,
  dp.manually_selected,
  dp.featured,
  coalesce(m.approved_property_count, 0) as approved_property_count,
  coalesce(m.reviewed_local_content_count, 0) as reviewed_local_content_count,
  coalesce(m.property_views_30d, 0) as property_views_30d,
  coalesce(m.engagement_30d, 0) as engagement_30d,
  coalesce(m.contact_activity_30d, 0) as contact_activity_30d,
  dp.published_at,
  dp.updated_at
from public.location_nodes l
join public.location_nodes state on state.id = l.parent_id and state.level = 'state'
join public.destination_profiles dp on dp.location_id = l.id
left join public.destination_quality_metrics m on m.location_id = l.id
where l.level = 'city_town'
  and l.is_active
  and dp.publication_status in ('published', 'upcoming');

grant select on public.destination_discovery_summary to anon, authenticated;

comment on view public.destination_discovery_summary is
  'Discovery feed for destinations using only stored metrics (Stage 10).';

create index if not exists destination_profiles_featured_idx
  on public.destination_profiles (featured, display_order)
  where featured = true;

-- ---------------------------------------------------------------------------
-- 4. Local directory counts per city (real published + verified only)
-- ---------------------------------------------------------------------------
create or replace view public.city_directory_counts
with (security_barrier = true)
as
select
  city.id as location_id,
  city.slug as city_slug,
  city.name as city_name,
  (select count(*)::integer from public.attractions a
     where a.location_id = city.id and a.publication_status = 'published' and a.verification_status = 'verified') as attractions_count,
  (select count(*)::integer from public.local_businesses b
     where b.location_id = city.id and b.publication_status = 'published' and b.verification_status = 'verified') as businesses_count,
  (select count(*)::integer from public.events e
     where e.location_id = city.id and e.publication_status = 'published' and e.verification_status = 'verified'
       and (e.ends_at is null or e.ends_at >= now())) as events_count
from public.location_nodes city
where city.level = 'city_town' and city.is_active;

grant select on public.city_directory_counts to anon, authenticated;

comment on view public.city_directory_counts is
  'Actual published+verified directory counts per city. Zero means none published.';
