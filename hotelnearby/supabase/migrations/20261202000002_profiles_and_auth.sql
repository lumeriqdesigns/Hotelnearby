-- Hotelnearby / 002 / Profiles, roles and admin protection
--
-- Security model:
--   * Anyone who signs up through the app becomes a 'provider'. The signup form can NOT choose a role.
--   * The 'admin' role can only be granted from the Supabase dashboard (SQL editor) or with the
--     service-role key. App users, including admins, cannot change roles through the API.
--   * Row Level Security is the real protection. Middleware redirects are only for a good experience.

create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  email             text not null,
  full_name         text,
  phone             text,
  role              public.user_role not null default 'provider',
  status            public.account_status not null default 'active',
  terms_accepted_at timestamptz,
  terms_version     text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint profiles_phone_format check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$')
);

-- One account per phone number (also supports the once-only free trial).
create unique index profiles_phone_key on public.profiles (phone) where phone is not null;
create index profiles_role_idx on public.profiles (role);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Helper used by RLS policies and server code. SECURITY DEFINER so it can read profiles without recursion.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.status = 'active'
  );
$$;

-- Creates the profile row whenever a new auth user appears. The role is ALWAYS 'provider' here.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta    jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_phone text  := nullif(trim(meta ->> 'phone'), '');
begin
  -- Keep only valid E.164 numbers (+2348012345678). Drop duplicates quietly; the user can add one later.
  if v_phone is not null and v_phone !~ '^\+[1-9][0-9]{7,14}$' then
    v_phone := null;
  end if;
  if v_phone is not null and exists (select 1 from public.profiles where phone = v_phone) then
    v_phone := null;
  end if;

  insert into public.profiles (id, email, full_name, phone, role, terms_accepted_at, terms_version)
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(trim(meta ->> 'full_name'), ''),
    v_phone,
    'provider',
    case when meta ->> 'terms_accepted' = 'true' then now() end,
    case when meta ->> 'terms_accepted' = 'true' then nullif(meta ->> 'terms_version', '') end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in step with auth.users.email.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- Blocks privilege escalation from the API.
--   auth.uid() is null  -> SQL editor, migrations, service-role key (trusted)
--   pg_trigger_depth()>1 -> change made by another trigger (trusted)
create or replace function public.guard_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Roles can only be changed from the Supabase dashboard.' using errcode = '42501';
  end if;

  if new.status is distinct from old.status and not public.is_admin() then
    raise exception 'Only an admin can change an account status.' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.guard_profile_columns();

-- Row Level Security
alter table public.profiles enable row level security;

create policy "profiles: read own"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles: admins read all"
  on public.profiles for select to authenticated
  using (public.is_admin());

create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "profiles: admins update"
  on public.profiles for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- No insert or delete policies: rows are created by the trigger and removed with the auth user.
revoke all on public.profiles from anon, authenticated;
grant select, update on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- HOW TO CREATE YOUR FIRST ADMIN (run once in the Supabase SQL editor):
--   1. Dashboard > Authentication > Users > Add user (email + password, tick "Auto confirm").
--   2. Then run:
--        update public.profiles set role = 'admin' where email = 'you@example.com';
--   Only do this for people you trust. To remove access, set role back to 'provider'.
-- ---------------------------------------------------------------------------
