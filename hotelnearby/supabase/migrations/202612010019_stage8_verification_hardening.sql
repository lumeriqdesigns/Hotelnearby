-- Hotelnearby Stage 8: harden verification evidence lifecycle and audit submissions.
-- Additive and safe to apply after migrations 001-018. No existing rows are deleted.

-- A provider may remove an abandoned upload, but cannot remove evidence already
-- attached to a verification record. Evidence remains private in Storage.
drop policy if exists "Providers may remove own unsubmitted evidence objects" on storage.objects;
create policy "Providers may remove only unreferenced verification evidence"
on storage.objects for delete to authenticated
using (
  bucket_id = 'property-verification'
  and public.can_manage_property((storage.foldername(name))[1]::uuid)
  and not exists (
    select 1
    from public.verification_records vr
    cross join lateral jsonb_array_elements(vr.evidence) as evidence_item(value)
    where vr.property_id = (storage.foldername(name))[1]::uuid
      and evidence_item.value ->> 'reference' = name
  )
);

-- Record provider submissions in the dedicated trust audit stream. The provider
-- cannot write audit events directly; this SECURITY DEFINER trigger records the
-- authenticated submitter and only non-sensitive metadata.
create or replace function public.audit_verification_record_trust_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.trust_audit_events(actor_id, entity_type, entity_id, action, metadata)
  values (new.submitted_by, 'verification', new.id, 'submitted',
    jsonb_build_object('property_id', new.property_id, 'verification_type', new.verification_type, 'status', new.status));
  return new;
end;
$$;

drop trigger if exists verification_records_trust_event on public.verification_records;
create trigger verification_records_trust_event
after insert on public.verification_records
for each row execute function public.audit_verification_record_trust_event();

comment on function public.audit_verification_record_trust_event() is
  'Stage 8: appends verification submission events; administrator decisions are audited by the existing decision RPC without storing document contents or identity numbers.';
