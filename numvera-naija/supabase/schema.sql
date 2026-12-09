-- Numvera Naija blog schema. Run once in Supabase: SQL Editor -> New query -> paste -> Run.

-- 1. Who is allowed to manage the blog -------------------------------------
create table if not exists public.admin_users (
  email text primary key
);
alter table public.admin_users enable row level security;
-- No policies on purpose: nobody can read this table directly, only is_admin() can.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- 2. Categories ----------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);

-- 3. Posts ---------------------------------------------------------------------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  excerpt text,
  short_answer text,                 -- 40-60 word direct answer shown at the top (good for AI search)
  body text not null default '',     -- Markdown
  cover_image_url text,
  cover_image_alt text,
  category_id uuid references public.categories(id) on delete set null,
  tags text[] not null default '{}',
  post_type text not null default 'article' check (post_type in ('article','guide','news')),
  status text not null default 'draft' check (status in ('draft','scheduled','published')),
  published_at timestamptz,
  seo_title text,
  meta_description text,
  focus_keyword text,
  canonical_url text,
  noindex boolean not null default false,
  faq jsonb not null default '[]'::jsonb,   -- [{ "q": "...", "a": "..." }]
  related_tools text[] not null default '{}', -- tool slugs from lib/tools.ts
  author_name text not null default 'Numvera Naija Team',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists posts_status_published_idx on public.posts (status, published_at desc);
create index if not exists posts_category_idx on public.posts (category_id);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
before update on public.posts
for each row execute function public.set_updated_at();

-- 4. Revision history ------------------------------------------------------------
create table if not exists public.post_revisions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  title text not null,
  body text not null,
  saved_by text,
  created_at timestamptz not null default now()
);
create index if not exists post_revisions_post_idx on public.post_revisions (post_id, created_at desc);

-- 5. Row level security -----------------------------------------------------------
alter table public.categories enable row level security;
alter table public.posts enable row level security;
alter table public.post_revisions enable row level security;

drop policy if exists "categories public read" on public.categories;
create policy "categories public read" on public.categories
  for select using (true);

drop policy if exists "categories admin write" on public.categories;
create policy "categories admin write" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

-- Visitors only see live posts. Scheduled posts go live automatically once published_at passes.
drop policy if exists "posts public read live" on public.posts;
create policy "posts public read live" on public.posts
  for select using (
    (status in ('published','scheduled') and published_at is not null and published_at <= now())
    or public.is_admin()
  );

drop policy if exists "posts admin write" on public.posts;
create policy "posts admin write" on public.posts
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "revisions admin only" on public.post_revisions;
create policy "revisions admin only" on public.post_revisions
  for all using (public.is_admin()) with check (public.is_admin());

-- 6. Image storage ----------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('blog-images', 'blog-images', true)
on conflict (id) do nothing;

drop policy if exists "blog images public read" on storage.objects;
create policy "blog images public read" on storage.objects
  for select using (bucket_id = 'blog-images');

drop policy if exists "blog images admin insert" on storage.objects;
create policy "blog images admin insert" on storage.objects
  for insert with check (bucket_id = 'blog-images' and public.is_admin());

drop policy if exists "blog images admin update" on storage.objects;
create policy "blog images admin update" on storage.objects
  for update using (bucket_id = 'blog-images' and public.is_admin());

drop policy if exists "blog images admin delete" on storage.objects;
create policy "blog images admin delete" on storage.objects
  for delete using (bucket_id = 'blog-images' and public.is_admin());

-- 7. Starter categories -----------------------------------------------------------
insert into public.categories (slug, name, description) values
  ('jamb-admission', 'JAMB & Admission', 'UTME, Post-UTME, cut-offs and admission guides.'),
  ('money', 'Money & Salary', 'PAYE, salary, loans and budgeting in naira.'),
  ('student-life', 'Student Life', 'CGPA, NELFUND and campus budgeting.'),
  ('nysc', 'NYSC', 'Allowance, camp and service-year planning.'),
  ('everyday', 'Everyday Tools', 'Fuel, percentages and other daily calculations.')
on conflict (slug) do nothing;

-- 8. After you create your login in Supabase (Authentication -> Users -> Add user),
--    allow that email to manage the blog. Replace the address, then run:
--
--    insert into public.admin_users (email) values ('you@example.com');
