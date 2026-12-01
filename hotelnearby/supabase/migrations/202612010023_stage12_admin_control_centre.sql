-- Stage 12 — Administrator Control Centre & Platform Operations (additive)
-- Platform settings, operational overview helpers, expanded audit coverage.

-- ---------------------------------------------------------------------------
-- 1. Platform settings (non-secret operational configuration)
-- ---------------------------------------------------------------------------
create table if not exists public.platform_settings (
  key text primary key check (length(trim(key)) between 2 and 80),
  value jsonb not null default '{}'::jsonb,
  description text check (description is null or length(description) <= 500),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from anon, authenticated;
grant select on public.platform_settings to authenticated;
grant insert, update, delete on public.platform_settings to authenticated;
grant all on public.platform_settings to service_role;

create policy "Administrators read platform settings"
  on public.platform_settings for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'administrator' and p.account_status = 'active'
  ));

create policy "Administrators manage platform settings"
  on public.platform_settings for all to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'administrator' and p.account_status = 'active'
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'administrator' and p.account_status = 'active'
  ));

-- Seed non-secret defaults (secrets stay in env)
insert into public.platform_settings (key, value, description) values
  ('support_whatsapp', '{"number":""}'::jsonb, 'Public support WhatsApp number (digits or +international).'),
  ('contact_email', '{"email":""}'::jsonb, 'Public contact email shown on contact pages.'),
  ('seo_defaults', '{"title_suffix":" | Hotelnearby","default_description":"Find places worth staying across Nigeria."}'::jsonb, 'Default SEO title suffix and description.'),
  ('homepage', '{"hero_title":"Find places worth staying.","hero_subtitle":"Discover approved accommodation across Nigeria."}'::jsonb, 'Homepage hero copy (non-secret).'),
  ('subscription_settings', '{"trial_days":0,"grace_days":3}'::jsonb, 'Subscription operational defaults.'),
  ('tax_configuration', '{"vat_percent":0,"label":"VAT"}'::jsonb, 'Display-only tax label/percent for invoices.'),
  ('notification_preferences', '{"email_admins_on_enquiry":true,"email_admins_on_report":true}'::jsonb, 'Admin notification preferences (email delivery still depends on provider config).')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Admin overview metrics function (real counts only)
-- ---------------------------------------------------------------------------
create or replace function public.admin_platform_overview()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  result jsonb;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'administrator' and p.account_status = 'active'
  ) then
    raise exception 'Administrator access required';
  end if;

  select jsonb_build_object(
    'total_properties', (select count(*) from public.properties),
    'published_properties', (select count(*) from public.properties where approval_status = 'approved' and is_active),
    'pending_approvals', (select count(*) from public.properties where approval_status = 'pending_review'),
    'registered_providers', (select count(*) from public.profiles where role = 'provider' and account_status = 'active'),
    'registered_visitors', (select count(*) from public.profiles where role = 'visitor' and account_status = 'active'),
    'provider_organisations', (select count(*) from public.provider_organisations),
    'active_subscriptions', (select count(*) from public.subscriptions where status = 'active'),
    'subscription_revenue_kobo', (
      select coalesce(sum(amount_kobo), 0) from public.subscription_payments
      where status in ('succeeded', 'partially_refunded', 'refunded')
    ),
    'paid_promotions', (
      select count(*) from public.promotional_placements
      where status in ('active', 'approved', 'scheduled', 'paid')
    ),
    'pending_verification', (
      select count(*) from public.properties where verification_status = 'pending'
    ),
    'pending_verification_records', (
      select count(*) from public.verification_records where status in ('submitted', 'in_review')
    ),
    'engagement_events_30d', (
      select count(*) from public.property_engagement_events
      where created_at > now() - interval '30 days'
    ),
    'enquiries_30d', (
      select count(*) from public.property_enquiries
      where created_at > now() - interval '30 days'
    ),
    'open_support_tickets', (
      select count(*) from public.support_tickets where status in ('open', 'pending', 'in_progress')
    ),
    'generated_at', now()
  ) into result;

  return result;
exception
  when undefined_table then
    -- Graceful degradation if optional tables not present
    return jsonb_build_object('error', 'Some tables are unavailable', 'generated_at', now());
end;
$$;

revoke all on function public.admin_platform_overview() from public;
grant execute on function public.admin_platform_overview() to authenticated;

comment on function public.admin_platform_overview() is
  'Administrator-only live platform statistics. Returns null-safe counts from existing tables (Stage 12).';

-- ---------------------------------------------------------------------------
-- 3. Helper to update a platform setting with audit
-- ---------------------------------------------------------------------------
create or replace function public.set_platform_setting(
  p_key text,
  p_value jsonb,
  p_description text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'administrator' and p.account_status = 'active'
  ) then
    raise exception 'Administrator access required';
  end if;

  insert into public.platform_settings (key, value, description, updated_by, updated_at)
  values (trim(p_key), coalesce(p_value, '{}'::jsonb), p_description, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value,
        description = coalesce(excluded.description, public.platform_settings.description),
        updated_by = auth.uid(),
        updated_at = now();

  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, reason, after_state)
  values (
    auth.uid(),
    'platform_setting.updated',
    'platform_setting',
    trim(p_key),
    'Platform setting updated',
    jsonb_build_object('key', trim(p_key), 'value', p_value)
  );

  return true;
end;
$$;

revoke all on function public.set_platform_setting(text, jsonb, text) from public;
grant execute on function public.set_platform_setting(text, jsonb, text) to authenticated;
