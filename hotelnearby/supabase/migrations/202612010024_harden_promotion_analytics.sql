-- Harden public promotion analytics: constrained RPC instead of service-role inserts.
-- Rate-limits noisy impression spam per session hash; validates promotion is live.

create or replace function public.record_promotion_analytics_event(
  p_promotion_id uuid,
  p_event_type text,
  p_session_hash text default null,
  p_referrer_host text default null,
  p_device_class text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_promo record;
  v_recent int;
  v_hash text;
  v_event text;
begin
  v_event := lower(trim(coalesce(p_event_type, '')));
  if v_event not in ('promotion.impression', 'promotion.click') then
    return jsonb_build_object('ok', false, 'error', 'invalid_event');
  end if;

  if p_promotion_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_promotion');
  end if;

  select pr.id, pr.property_id, pr.target_location_id, pr.status, pr.starts_at, pr.ends_at
    into v_promo
  from public.promotions pr
  where pr.id = p_promotion_id;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if v_promo.status not in ('active', 'scheduled')
     or v_promo.starts_at > now()
     or v_promo.ends_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'not_live');
  end if;

  v_hash := nullif(left(trim(coalesce(p_session_hash, '')), 128), '');

  -- Impression spam guard: max 8 identical impression events per promotion+hash per minute
  if v_event = 'promotion.impression' and v_hash is not null then
    select count(*) into v_recent
    from public.analytics_events ae
    where ae.promotion_id = p_promotion_id
      and ae.event_type = 'promotion.impression'
      and ae.session_hash = v_hash
      and ae.occurred_at > now() - interval '1 minute';
    if v_recent >= 8 then
      return jsonb_build_object('ok', true, 'deduped', true);
    end if;
  end if;

  -- Click guard: max 5 clicks per promotion+hash per minute
  if v_event = 'promotion.click' and v_hash is not null then
    select count(*) into v_recent
    from public.analytics_events ae
    where ae.promotion_id = p_promotion_id
      and ae.event_type = 'promotion.click'
      and ae.session_hash = v_hash
      and ae.occurred_at > now() - interval '1 minute';
    if v_recent >= 5 then
      return jsonb_build_object('ok', true, 'deduped', true);
    end if;
  end if;

  insert into public.analytics_events (
    event_type,
    property_id,
    location_id,
    promotion_id,
    user_id,
    session_hash,
    referrer_host,
    device_class
  ) values (
    v_event,
    v_promo.property_id,
    v_promo.target_location_id,
    v_promo.id,
    auth.uid(),
    v_hash,
    nullif(left(trim(coalesce(p_referrer_host, '')), 120), ''),
    case
      when p_device_class in ('mobile', 'tablet', 'desktop', 'bot', 'unknown') then p_device_class
      else null
    end
  );

  return jsonb_build_object('ok', true, 'deduped', false);
end;
$$;

revoke all on function public.record_promotion_analytics_event(uuid, text, text, text, text) from public;
grant execute on function public.record_promotion_analytics_event(uuid, text, text, text, text) to anon, authenticated;

comment on function public.record_promotion_analytics_event(uuid, text, text, text, text) is
  'Public-safe promotion impression/click recorder. Validates live promotion; rate-limits by session hash; no direct table grants to anon.';

-- Helper for click redirects: resolve live promotion slug without service role
create or replace function public.get_live_promotion_redirect(p_promotion_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row record;
begin
  if p_promotion_id is null then
    return jsonb_build_object('ok', false);
  end if;

  select pr.id, p.slug
    into v_row
  from public.promotions pr
  join public.properties p on p.id = pr.property_id
  where pr.id = p_promotion_id
    and pr.status in ('active', 'scheduled')
    and pr.starts_at <= now()
    and pr.ends_at > now()
    and p.approval_status = 'approved'
    and coalesce(p.is_active, true);

  if not found or v_row.slug is null then
    return jsonb_build_object('ok', false);
  end if;

  return jsonb_build_object('ok', true, 'slug', v_row.slug, 'promotion_id', v_row.id);
end;
$$;

revoke all on function public.get_live_promotion_redirect(uuid) from public;
grant execute on function public.get_live_promotion_redirect(uuid) to anon, authenticated;
