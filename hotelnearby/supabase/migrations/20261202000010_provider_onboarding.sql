-- Hotelnearby / 010 / Provider onboarding town and pre-trial logo uploads.
-- Forward-only migration: keep migrations 001-009 immutable.

alter table public.providers
  add column if not exists location_id uuid references public.locations(id) on delete restrict;

create index if not exists providers_location_idx on public.providers(location_id);

-- A provider must be able to add a logo while completing onboarding, before
-- they have started a trial. Restrict uploads to their own one-level folder.
drop policy if exists "provider logos: upload own" on storage.objects;
create policy "provider logos: upload own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'provider-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1
  );

-- Keep the logo bucket's existing read/update/delete ownership policies.

-- Enforce the trial-attempt limit inside the SECURITY DEFINER RPC itself so
-- direct authenticated RPC calls cannot bypass the server-action limiter.
create or replace function public.start_free_trial(p_plan_slug text)
returns public.subscriptions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_profile public.profiles;
  v_plan    public.plans;
  v_sub     public.subscriptions;
  v_email   text;
begin
  if v_uid is null then
    raise exception 'Please sign in first.' using errcode = '28000';
  end if;

  if not public.rate_limit_hit('free-trial:user:' || v_uid::text, 3600, 3) then
    raise exception 'Too many free trial attempts. Please wait before trying again.';
  end if;

  select * into v_profile from public.profiles where id = v_uid and status = 'active';
  if not found then raise exception 'This account is not active.'; end if;
  if v_profile.role <> 'provider' then raise exception 'Only hotel providers can start a free trial.'; end if;
  if not exists (select 1 from public.providers where id = v_uid) then
    raise exception 'Complete your business profile before starting a trial.';
  end if;
  if v_profile.terms_accepted_at is null then
    raise exception 'Accept the Terms and Privacy Policy before starting a trial.';
  end if;
  if v_profile.phone is null then
    raise exception 'Add your phone number to your profile before starting a trial.';
  end if;

  select * into v_plan from public.plans where slug = p_plan_slug and is_active;
  if not found then raise exception 'That plan is not available.'; end if;

  if exists (
    select 1 from public.subscriptions
    where provider_id = v_uid and status in ('trialing', 'active', 'past_due')
  ) then raise exception 'You already have an active trial or subscription.'; end if;

  v_email := regexp_replace(lower(trim(v_profile.email)), '\+[^@]*@', '@');
  begin
    insert into public.trial_claims (user_id, email_normalized, phone_normalized)
    values (v_uid, v_email, v_profile.phone);
  exception when unique_violation then
    raise exception 'The free trial can only be used once per person. Choose a plan to continue.';
  end;

  insert into public.subscriptions (provider_id, plan_id, status, trial_started_at, trial_ends_at)
  values (v_uid, v_plan.id, 'trialing', now(), now() + interval '14 days')
  returning * into v_sub;

  return v_sub;
end;
$$;

revoke execute on function public.start_free_trial(text) from public, anon;
grant execute on function public.start_free_trial(text) to authenticated;
