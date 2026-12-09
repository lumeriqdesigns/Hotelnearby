-- WP11: a visitor contributes at most one listing view per listing per UTC day.
-- visitor_key is already a daily-rotating hash of IP, user-agent and the UTC date;
-- raw IP addresses and user-agent strings are never stored in listing_events.

delete from public.listing_events older
using public.listing_events newer
where older.event_type = 'view'
  and newer.event_type = 'view'
  and older.listing_id = newer.listing_id
  and older.visitor_key = newer.visitor_key
  and older.id > newer.id;

create unique index if not exists listing_events_one_daily_view_idx
  on public.listing_events (listing_id, visitor_key)
  where event_type = 'view';

create or replace function public.record_listing_view(p_listing_id uuid, p_visitor_key text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_count integer;
begin
  if p_listing_id is null or p_visitor_key is null or char_length(p_visitor_key) <> 64 then
    raise exception 'Invalid listing view event.';
  end if;

  insert into public.listing_events (listing_id, event_type, visitor_key)
  values (p_listing_id, 'view', p_visitor_key)
  on conflict (listing_id, visitor_key) where event_type = 'view' do nothing;

  get diagnostics inserted_count = row_count;
  return inserted_count = 1;
end;
$$;

revoke all on function public.record_listing_view(uuid, text) from public, anon, authenticated;
grant execute on function public.record_listing_view(uuid, text) to service_role;
