-- Stage 11 — Travel Journal, Events & Content Management (additive)
-- Featured articles, author profiles, public event submissions, discovery helpers.

-- ---------------------------------------------------------------------------
-- 1. Featured articles
-- ---------------------------------------------------------------------------
alter table public.blog_articles
  add column if not exists is_featured boolean not null default false;

create index if not exists blog_articles_featured_published_idx
  on public.blog_articles (is_featured, published_at desc)
  where is_featured = true and status = 'published';

comment on column public.blog_articles.is_featured is
  'Administrator/editor flag for homepage and journal highlights (Stage 11).';

-- ---------------------------------------------------------------------------
-- 2. Author profiles (optional bio for journal authors)
-- ---------------------------------------------------------------------------
create table if not exists public.journal_author_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(slug) between 2 and 80),
  bio text check (bio is null or length(trim(bio)) between 40 and 1200),
  avatar_url text check (avatar_url is null or avatar_url ~ '^https://'),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists journal_author_profiles_public_slug_idx
  on public.journal_author_profiles (slug)
  where is_public = true;

alter table public.journal_author_profiles enable row level security;
revoke all on public.journal_author_profiles from anon, authenticated;
grant select on public.journal_author_profiles to anon, authenticated;
grant insert, update, delete on public.journal_author_profiles to authenticated;
grant all on public.journal_author_profiles to service_role;

create policy "Public reads public author profiles"
  on public.journal_author_profiles for select to anon, authenticated
  using (is_public = true or public.has_staff_permission('content.manage'));

create policy "Staff manage author profiles"
  on public.journal_author_profiles for all to authenticated
  using (public.has_staff_permission('content.manage'))
  with check (public.has_staff_permission('content.manage'));

create trigger journal_author_profiles_touch
  before update on public.journal_author_profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Public event submissions (visitor proposals, staff moderate)
-- ---------------------------------------------------------------------------
create table if not exists public.event_submissions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 3 and 160),
  event_type text not null check (event_type in (
    'concert','festival','conference','exhibition','sports','trade_fair','cultural','community','other'
  )),
  city_name text not null check (length(trim(city_name)) between 2 and 120),
  venue_name text check (venue_name is null or length(trim(venue_name)) between 2 and 160),
  starts_at timestamptz not null,
  ends_at timestamptz,
  description text not null check (length(trim(description)) between 40 and 3000),
  organiser_name text not null check (length(trim(organiser_name)) between 2 and 120),
  organiser_contact text not null check (length(trim(organiser_contact)) between 5 and 180),
  official_website text check (official_website is null or official_website ~ '^https://'),
  ticket_url text check (ticket_url is null or ticket_url ~ '^https://'),
  submitter_name text not null check (length(trim(submitter_name)) between 2 and 120),
  submitter_contact text not null check (length(trim(submitter_contact)) between 5 and 180),
  status text not null default 'pending'
    check (status in ('pending','accepted','rejected','spam')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text check (review_notes is null or length(review_notes) <= 1000),
  created_event_id uuid references public.events(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);

create index if not exists event_submissions_status_created_idx
  on public.event_submissions (status, created_at desc);

alter table public.event_submissions enable row level security;
revoke all on public.event_submissions from anon, authenticated;
grant insert on public.event_submissions to anon, authenticated;
grant select, update on public.event_submissions to authenticated;
grant all on public.event_submissions to service_role;

-- Anyone can submit; only staff can read/moderate
create policy "Anyone can submit events"
  on public.event_submissions for insert to anon, authenticated
  with check (status = 'pending');

create policy "Staff read event submissions"
  on public.event_submissions for select to authenticated
  using (public.has_staff_permission('events.manage') or public.has_staff_permission('content.manage')
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'administrator'));

create policy "Staff update event submissions"
  on public.event_submissions for update to authenticated
  using (public.has_staff_permission('events.manage') or public.has_staff_permission('content.manage')
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'administrator'));

-- Rate-limited public submission function
create or replace function public.submit_public_event(
  p_title text,
  p_event_type text,
  p_city_name text,
  p_venue_name text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_description text,
  p_organiser_name text,
  p_organiser_contact text,
  p_official_website text,
  p_ticket_url text,
  p_submitter_name text,
  p_submitter_contact text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_type text := lower(trim(coalesce(p_event_type, '')));
begin
  if length(trim(coalesce(p_title, ''))) < 3 then raise exception 'Title is required'; end if;
  if v_type not in ('concert','festival','conference','exhibition','sports','trade_fair','cultural','community','other') then
    raise exception 'Invalid event type';
  end if;
  if p_starts_at is null or p_starts_at < now() - interval '1 day' then
    raise exception 'Start date must be in the future or today';
  end if;
  if length(trim(coalesce(p_description, ''))) < 40 then raise exception 'Description is too short'; end if;
  if length(trim(coalesce(p_submitter_contact, ''))) < 5 then raise exception 'Contact is required'; end if;

  -- Light rate limit by submitter contact
  if (select count(*) from public.event_submissions
      where submitter_contact = trim(p_submitter_contact)
        and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many submissions in a short period';
  end if;

  insert into public.event_submissions (
    title, event_type, city_name, venue_name, starts_at, ends_at, description,
    organiser_name, organiser_contact, official_website, ticket_url,
    submitter_name, submitter_contact
  ) values (
    trim(p_title), v_type, trim(p_city_name), nullif(trim(coalesce(p_venue_name, '')), ''),
    p_starts_at, p_ends_at, trim(p_description),
    trim(p_organiser_name), trim(p_organiser_contact),
    nullif(trim(coalesce(p_official_website, '')), ''),
    nullif(trim(coalesce(p_ticket_url, '')), ''),
    trim(p_submitter_name), trim(p_submitter_contact)
  );
  return true;
end;
$$;

revoke all on function public.submit_public_event(text,text,text,text,timestamptz,timestamptz,text,text,text,text,text,text,text) from public;
grant execute on function public.submit_public_event(text,text,text,text,timestamptz,timestamptz,text,text,text,text,text,text,text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Public tag archive helper view
-- ---------------------------------------------------------------------------
create or replace view public.public_journal_tags
with (security_barrier = true)
as
select
  t.id,
  t.name,
  t.slug,
  count(a.id)::integer as article_count
from public.blog_tags t
join public.blog_article_tags atg on atg.tag_id = t.id
join public.blog_articles a on a.id = atg.article_id
where a.status = 'published' and a.published_at <= now()
group by t.id, t.name, t.slug
having count(a.id) > 0;

grant select on public.public_journal_tags to anon, authenticated;

comment on view public.public_journal_tags is
  'Tags that have at least one published article (Stage 11).';
