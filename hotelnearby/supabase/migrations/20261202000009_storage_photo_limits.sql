-- Hotelnearby / 009 / Enforce listing photo limits at the Storage boundary.
-- Migration 006 checked ownership and subscription access but allowed a provider
-- to upload unlimited objects directly without inserting listing_images rows.
-- This migration closes that bypass without changing the original migrations.

create or replace function public.can_upload_listing_image(
  p_user_id uuid,
  p_listing_id text
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_listing_owner uuid;
  v_photo_limit integer;
  v_photo_count bigint;
  v_listing_id uuid;
begin
  -- A storage policy may only call this for the currently authenticated owner.
  if auth.uid() is null or auth.uid() is distinct from p_user_id then
    return false;
  end if;

  if p_listing_id is null or p_listing_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  v_listing_id := p_listing_id::uuid;

  -- Serialize uploads and listing_images inserts for this listing so two
  -- concurrent requests cannot both pass the last available photo slot.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_listing_id::text), 1);

  select l.provider_id
    into v_listing_owner
    from public.listings l
   where l.id = v_listing_id;

  if v_listing_owner is null or v_listing_owner is distinct from p_user_id then
    return false;
  end if;

  select p.photo_limit
    into v_photo_limit
    from public.subscriptions s
    join public.plans p on p.id = s.plan_id
   where s.provider_id = p_user_id
     and public.subscription_has_access(s)
   order by p.priority_rank desc, p.regular_price_kobo desc
   limit 1;

  if v_photo_limit is null then
    return false;
  end if;

  -- Storage is the authoritative count for uploaded image objects. The path
  -- convention is listing-images/<provider UUID>/<listing UUID>/<filename>.
  select count(*)
    into v_photo_count
    from storage.objects o
   where o.bucket_id = 'listing-images'
     and (storage.foldername(o.name))[1] = p_user_id::text
     and (storage.foldername(o.name))[2] = v_listing_id::text;

  return v_photo_count < v_photo_limit;
end;
$$;

revoke all on function public.can_upload_listing_image(uuid, text) from public, anon;
grant execute on function public.can_upload_listing_image(uuid, text) to authenticated;

-- Replace the original combined upload policy with separate logo and listing
-- image policies. Logos do not consume a listing's photo allowance.
drop policy if exists "provider files: upload own" on storage.objects;

create policy "provider logos: upload own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'provider-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.provider_has_active_access((select auth.uid()))
  );

create policy "provider listing images: upload within plan limit"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 2
    and public.can_upload_listing_image(
      (select auth.uid()),
      (storage.foldername(name))[2]
    )
  );


-- The original count-only triggers were correct for sequential requests but
-- could race when two create requests arrived at the same time. Serialize
-- listing/photo quota checks per provider/listing.
create or replace function public.enforce_listing_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer;
  v_count integer;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.provider_id::text), 0);
  v_limit := (public.current_plan(new.provider_id)).listing_limit;
  if v_limit is null then
    raise exception 'Start your free trial or choose a plan to add listings.';
  end if;

  select count(*) into v_count from public.listings where provider_id = new.provider_id;
  if v_count >= v_limit then
    raise exception 'Your plan allows up to % listing(s). Upgrade to add more.', v_limit;
  end if;
  return new;
end;
$$;

create or replace function public.enforce_photo_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_provider uuid;
  v_limit integer;
  v_count integer;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.listing_id::text), 1);
  select provider_id into v_provider from public.listings where id = new.listing_id;
  v_limit := (public.current_plan(v_provider)).photo_limit;
  if v_limit is null then
    raise exception 'An active trial or subscription is required to upload photos.';
  end if;

  select count(*) into v_count from public.listing_images where listing_id = new.listing_id;
  if v_count >= v_limit then
    raise exception 'Your plan allows up to % photos per listing.', v_limit;
  end if;
  return new;
end;
$$;
