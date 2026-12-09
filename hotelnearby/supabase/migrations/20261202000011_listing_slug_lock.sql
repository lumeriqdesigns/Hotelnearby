-- Hotelnearby / 011 / Lock public slugs after listing approval.
-- Providers may refine a draft, pending or rejected listing slug. Once an
-- administrator approves it, its public URL is immutable for stability.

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
      if old.status = 'approved' and new.slug is distinct from old.slug then
        raise exception 'The public URL is locked after a listing is approved.' using errcode = '42501';
      end if;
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
