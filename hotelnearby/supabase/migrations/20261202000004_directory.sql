-- Hotelnearby / 004 / Locations, providers, listings, photos, enquiries
--
-- Visibility rule for the public: a listing shows only when
--   status = 'approved'  AND  not paused by the provider  AND  the provider has an active trial/subscription.

-- ---------------------------------------------------------------- locations (add a row to add a town)
create table public.locations (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  state           text not null default 'Kwara',
  description     text,
  cover_image_url text,
  latitude        numeric(9, 6),
  longitude       numeric(9, 6),
  is_active       boolean not null default true,
  sort_order      smallint not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger locations_updated_at
  before update on public.locations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- providers (business details)
create table public.providers (
  id              uuid primary key references public.profiles (id) on delete cascade,
  business_name   text not null check (char_length(business_name) between 2 and 120),
  description     text check (char_length(description) <= 2000),
  contact_phone   text check (contact_phone  is null or contact_phone  ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp_number text check (whatsapp_number is null or whatsapp_number ~ '^\+[1-9][0-9]{7,14}$'),
  address         text,
  logo_url        text,
  is_verified     boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger providers_updated_at
  before update on public.providers
  for each row execute function public.set_updated_at();

create or replace function public.guard_provider_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or pg_trigger_depth() > 1 or public.is_admin() then
    return new;
  end if;
  -- Only admins can mark a provider as verified.
  if tg_op = 'INSERT' then
    new.is_verified := false;
  else
    new.is_verified := old.is_verified;
  end if;
  return new;
end;
$$;

create trigger providers_guard
  before insert or update on public.providers
  for each row execute function public.guard_provider_columns();

-- ---------------------------------------------------------------- listings
create table public.listings (
  id               uuid primary key default gen_random_uuid(),
  provider_id      uuid not null references public.providers (id) on delete cascade,
  location_id      uuid not null references public.locations (id),
  title            text not null check (char_length(title) between 3 and 120),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  type             public.listing_type not null default 'hotel',
  description      text check (char_length(description) <= 5000),
  address          text,
  latitude         numeric(9, 6),
  longitude        numeric(9, 6),
  price_from_kobo  integer check (price_from_kobo >= 0),
  price_to_kobo    integer check (price_to_kobo >= 0),
  amenities        text[] not null default '{}',
  cover_image_url  text,
  status           public.listing_status not null default 'draft',
  rejection_reason text,
  is_paused        boolean not null default false,   -- provider-controlled "hide for now"
  is_featured      boolean not null default false,   -- maintained from the provider's plan
  rank             smallint not null default 0,      -- maintained from the provider's plan
  approved_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint listings_price_order check (price_to_kobo is null or price_from_kobo is null or price_to_kobo >= price_from_kobo)
);

create index listings_provider_idx on public.listings (provider_id);
create index listings_browse_idx   on public.listings (location_id, rank desc, created_at desc)
  where status = 'approved' and not is_paused;
create index listings_title_trgm   on public.listings using gin (title extensions.gin_trgm_ops);

create trigger listings_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

-- What providers may and may not change.
create or replace function public.guard_listing_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_privileged boolean := (auth.uid() is null or pg_trigger_depth() > 1 or public.is_admin());
  v_plan       public.plans;
begin
  if tg_op = 'INSERT' then
    if not v_privileged then
      if new.status not in ('draft', 'pending') then
        raise exception 'A new listing must be saved as a draft or submitted for review.' using errcode = '42501';
      end if;
      v_plan := public.current_plan(new.provider_id);
      new.rejection_reason := null;
      new.approved_at      := null;
      new.is_featured      := coalesce(v_plan.featured_slots, false);
      new.rank             := coalesce(v_plan.priority_rank, 0);
    end if;
    if new.status = 'approved' then
      new.approved_at := now();
    end if;
  else
    if not v_privileged then
      if new.status is distinct from old.status
         and not (old.status in ('draft', 'rejected') and new.status = 'pending') then
        raise exception 'Only an admin can change the review status of a listing.' using errcode = '42501';
      end if;
      new.provider_id      := old.provider_id;
      new.rejection_reason := old.rejection_reason;
      new.approved_at      := old.approved_at;
      new.is_featured      := old.is_featured;
      new.rank             := old.rank;
    end if;
    if new.status = 'approved' and old.status is distinct from 'approved' then
      new.approved_at      := now();
      new.rejection_reason := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger listings_guard
  before insert or update on public.listings
  for each row execute function public.guard_listing_columns();

-- Plan limit: number of listings.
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

create trigger listings_limit
  before insert on public.listings
  for each row execute function public.enforce_listing_limit();

-- Keep rank and the Featured badge in step with the provider's plan whenever the subscription changes.
create or replace function public.sync_listing_rank()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan public.plans;
begin
  v_plan := public.current_plan(new.provider_id);
  update public.listings
     set rank        = coalesce(v_plan.priority_rank, 0),
         is_featured = coalesce(v_plan.featured_slots, false)
   where provider_id = new.provider_id
     and (rank is distinct from coalesce(v_plan.priority_rank, 0)
          or is_featured is distinct from coalesce(v_plan.featured_slots, false));
  return new;
end;
$$;

create trigger subscriptions_sync_rank
  after insert or update on public.subscriptions
  for each row execute function public.sync_listing_rank();

-- ---------------------------------------------------------------- listing photos
create table public.listing_images (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid not null references public.listings (id) on delete cascade,
  storage_path text not null unique,
  url          text not null,
  alt          text,
  position     smallint not null default 0,
  created_at   timestamptz not null default now()
);

create index listing_images_listing_idx on public.listing_images (listing_id, position);

-- Plan limit: photos per listing.
create or replace function public.enforce_photo_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_provider uuid;
  v_limit    integer;
  v_count    integer;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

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

create trigger listing_images_limit
  before insert on public.listing_images
  for each row execute function public.enforce_photo_limit();

-- ---------------------------------------------------------------- enquiries (visitors need no account)
create table public.enquiries (
  id            uuid primary key default gen_random_uuid(),
  listing_id    uuid not null references public.listings (id) on delete cascade,
  provider_id   uuid not null references public.providers (id) on delete cascade,
  visitor_name  text not null check (char_length(visitor_name) between 2 and 100),
  visitor_phone text check (visitor_phone is null or char_length(visitor_phone) between 7 and 20),
  visitor_email text check (visitor_email is null or (char_length(visitor_email) <= 254 and visitor_email like '%_@_%._%')),
  message       text not null check (char_length(message) between 5 and 1000),
  check_in      date,
  check_out     date,
  guests        smallint check (guests between 1 and 50),
  consent       boolean not null check (consent),
  status        public.enquiry_status not null default 'new',
  read_at       timestamptz,
  created_at    timestamptz not null default now(),
  constraint enquiries_contact_required check (visitor_phone is not null or visitor_email is not null),
  constraint enquiries_dates_order check (check_out is null or check_in is null or check_out >= check_in)
);

create index enquiries_provider_idx on public.enquiries (provider_id, created_at desc);
create index enquiries_listing_idx  on public.enquiries (listing_id);

-- The provider is derived from the listing, so a visitor can never aim an enquiry at someone else.
create or replace function public.enquiries_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  select provider_id into new.provider_id from public.listings where id = new.listing_id;
  if new.provider_id is null then
    raise exception 'Listing not found.';
  end if;
  new.status  := 'new';
  new.read_at := null;
  return new;
end;
$$;

create trigger enquiries_before_insert
  before insert on public.enquiries
  for each row execute function public.enquiries_before_insert();

-- Providers may only change status and read_at.
create or replace function public.guard_enquiry_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  new.listing_id    := old.listing_id;
  new.provider_id   := old.provider_id;
  new.visitor_name  := old.visitor_name;
  new.visitor_phone := old.visitor_phone;
  new.visitor_email := old.visitor_email;
  new.message       := old.message;
  new.check_in      := old.check_in;
  new.check_out     := old.check_out;
  new.guests        := old.guests;
  new.consent       := old.consent;
  new.created_at    := old.created_at;
  return new;
end;
$$;

create trigger enquiries_guard_update
  before update on public.enquiries
  for each row execute function public.guard_enquiry_update();

-- ---------------------------------------------------------------- Row Level Security
alter table public.locations      enable row level security;
alter table public.providers      enable row level security;
alter table public.listings       enable row level security;
alter table public.listing_images enable row level security;
alter table public.enquiries      enable row level security;

-- locations
create policy "locations: public read active"
  on public.locations for select to anon, authenticated
  using (is_active);
create policy "locations: admins manage"
  on public.locations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- providers
create policy "providers: public read those with a live listing"
  on public.providers for select to anon, authenticated
  using (
    public.provider_has_active_access(id)
    and exists (select 1 from public.listings l where l.provider_id = providers.id)
  );
create policy "providers: read own"
  on public.providers for select to authenticated
  using (id = (select auth.uid()));
create policy "providers: insert own"
  on public.providers for insert to authenticated
  with check (id = (select auth.uid()));
create policy "providers: update own"
  on public.providers for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
create policy "providers: admins manage"
  on public.providers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- listings
create policy "listings: public read live"
  on public.listings for select to anon, authenticated
  using (
    status = 'approved'
    and not is_paused
    and public.provider_has_active_access(provider_id)
  );
create policy "listings: read own"
  on public.listings for select to authenticated
  using (provider_id = (select auth.uid()));
create policy "listings: insert own"
  on public.listings for insert to authenticated
  with check (provider_id = (select auth.uid()));
create policy "listings: update own"
  on public.listings for update to authenticated
  using (provider_id = (select auth.uid()))
  with check (provider_id = (select auth.uid()));
create policy "listings: delete own"
  on public.listings for delete to authenticated
  using (provider_id = (select auth.uid()));
create policy "listings: admins manage"
  on public.listings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- listing_images: whoever can see the listing can see its photos (listings RLS applies inside the subquery)
create policy "listing_images: read when listing is visible"
  on public.listing_images for select to anon, authenticated
  using (exists (select 1 from public.listings l where l.id = listing_images.listing_id));
create policy "listing_images: insert own"
  on public.listing_images for insert to authenticated
  with check (exists (
    select 1 from public.listings l
    where l.id = listing_images.listing_id and l.provider_id = (select auth.uid())
  ));
create policy "listing_images: update own"
  on public.listing_images for update to authenticated
  using (exists (
    select 1 from public.listings l
    where l.id = listing_images.listing_id and l.provider_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.listings l
    where l.id = listing_images.listing_id and l.provider_id = (select auth.uid())
  ));
create policy "listing_images: delete own"
  on public.listing_images for delete to authenticated
  using (exists (
    select 1 from public.listings l
    where l.id = listing_images.listing_id and l.provider_id = (select auth.uid())
  ));
create policy "listing_images: admins manage"
  on public.listing_images for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- enquiries: anyone can send one to a live listing. Nobody but the provider and admins can read them.
-- NOTE for the app: call .insert() WITHOUT .select(), because visitors cannot read rows back.
-- Also send enquiries through a server action that rate-limits and checks a honeypot field.
create policy "enquiries: visitors send to live listings"
  on public.enquiries for insert to anon, authenticated
  with check (
    consent
    and exists (select 1 from public.listings l where l.id = enquiries.listing_id)
  );
create policy "enquiries: providers read own"
  on public.enquiries for select to authenticated
  using (provider_id = (select auth.uid()));
create policy "enquiries: providers update own"
  on public.enquiries for update to authenticated
  using (provider_id = (select auth.uid()))
  with check (provider_id = (select auth.uid()));
create policy "enquiries: admins manage"
  on public.enquiries for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- grants
revoke all on public.locations, public.providers, public.listings, public.listing_images, public.enquiries
  from anon, authenticated;

grant select on public.locations, public.providers, public.listings, public.listing_images to anon;
grant insert on public.enquiries to anon;

grant select, insert, update, delete on public.locations, public.providers, public.listings,
  public.listing_images, public.enquiries to authenticated;
