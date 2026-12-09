-- Hotelnearby / 005 / Blog + journal, contact messages, legal documents, AI usage

-- ---------------------------------------------------------------- categories + posts
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz not null default now()
);

create table public.posts (
  id              uuid primary key default gen_random_uuid(),
  type            public.post_type not null,
  title           text not null check (char_length(title) between 3 and 160),
  slug            text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  excerpt         text check (char_length(excerpt) <= 320),
  body            text not null default '',
  cover_image_url text,
  cover_image_alt text,
  category_id     uuid references public.categories (id) on delete set null,
  location_id     uuid references public.locations (id) on delete set null,
  tags            text[] not null default '{}',
  author_id       uuid references public.profiles (id) on delete set null,
  status          public.post_status not null default 'draft',
  seo_title       text check (char_length(seo_title) <= 70),
  seo_description text check (char_length(seo_description) <= 170),
  published_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (type, slug)
);

create index posts_feed_idx on public.posts (type, published_at desc) where status = 'published';
create index posts_location_idx on public.posts (location_id) where status = 'published';

create trigger posts_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

create or replace function public.posts_before_write()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

create trigger posts_before_write
  before insert or update on public.posts
  for each row execute function public.posts_before_write();

-- ---------------------------------------------------------------- contact page messages
create table public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 2 and 100),
  email      text not null check (char_length(email) <= 254 and email like '%_@_%._%'),
  phone      text check (phone is null or char_length(phone) between 7 and 20),
  subject    text check (subject is null or char_length(subject) <= 150),
  message    text not null check (char_length(message) between 5 and 2000),
  is_handled boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- legal documents (terms, privacy)
create table public.legal_documents (
  id           uuid primary key default gen_random_uuid(),
  doc_type     text not null check (doc_type in ('terms', 'privacy')),
  version      text not null,
  title        text not null,
  content      text not null,
  is_current   boolean not null default false,
  published_at timestamptz not null default now(),
  unique (doc_type, version)
);

-- Only one current version per document type.
-- To publish a new version: set the old row's is_current = false first, then insert the new one as current.
create unique index legal_documents_one_current on public.legal_documents (doc_type) where is_current;

-- ---------------------------------------------------------------- AI usage (written by server code only)
create table public.ai_usage (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  feature           text not null,
  model             text,
  prompt_tokens     integer not null default 0,
  completion_tokens integer not null default 0,
  created_at        timestamptz not null default now()
);

create index ai_usage_user_month_idx on public.ai_usage (user_id, created_at desc);

-- Remaining AI calls this month. One AI request = one use. Admins are effectively unlimited.
-- Returns NULL if someone asks about another user.
create or replace function public.ai_quota_remaining(p_user uuid)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_quota integer;
  v_used  integer;
begin
  if auth.uid() is not null and auth.uid() <> p_user and not public.is_admin() then
    return null;
  end if;

  if exists (select 1 from public.profiles where id = p_user and role = 'admin') then
    return 1000000;
  end if;

  v_quota := coalesce((public.current_plan(p_user)).ai_monthly_quota, 0);
  select count(*) into v_used
  from public.ai_usage
  where user_id = p_user and created_at >= date_trunc('month', now());

  return greatest(v_quota - v_used, 0);
end;
$$;

revoke execute on function public.ai_quota_remaining(uuid) from public, anon;
grant execute on function public.ai_quota_remaining(uuid) to authenticated;

-- ---------------------------------------------------------------- Row Level Security
alter table public.categories       enable row level security;
alter table public.posts            enable row level security;
alter table public.contact_messages enable row level security;
alter table public.legal_documents  enable row level security;
alter table public.ai_usage         enable row level security;

create policy "categories: public read"
  on public.categories for select to anon, authenticated using (true);
create policy "categories: admins manage"
  on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "posts: public read published"
  on public.posts for select to anon, authenticated
  using (status = 'published' and published_at <= now());
create policy "posts: admins manage"
  on public.posts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Send contact messages through a server action that rate-limits and checks a honeypot field.
create policy "contact: anyone can send"
  on public.contact_messages for insert to anon, authenticated
  with check (is_handled = false);
create policy "contact: admins manage"
  on public.contact_messages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "legal: public read current"
  on public.legal_documents for select to anon, authenticated
  using (is_current);
create policy "legal: admins manage"
  on public.legal_documents for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "ai_usage: read own"
  on public.ai_usage for select to authenticated
  using (user_id = (select auth.uid()));
create policy "ai_usage: admins read"
  on public.ai_usage for select to authenticated
  using (public.is_admin());
-- No insert policy: the server writes usage rows with the service-role key.

revoke all on public.categories, public.posts, public.contact_messages, public.legal_documents, public.ai_usage
  from anon, authenticated;

grant select on public.categories, public.posts, public.legal_documents to anon;
grant insert on public.contact_messages to anon;

grant select, insert, update, delete on public.categories, public.posts,
  public.contact_messages, public.legal_documents to authenticated;
grant select on public.ai_usage to authenticated;
