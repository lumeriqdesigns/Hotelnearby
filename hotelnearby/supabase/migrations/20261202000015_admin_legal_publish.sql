-- WP12: publish legal document versions atomically. No admin_notes table is created in this migration.
create or replace function public.admin_publish_legal_document(
  p_doc_type text,
  p_version text,
  p_title text,
  p_content text
)
returns public.legal_documents
language plpgsql
security definer
set search_path = public
as $$
declare
  v_doc public.legal_documents;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;
  if p_doc_type not in ('terms', 'privacy') then
    raise exception 'Invalid legal document type.';
  end if;
  if length(trim(p_version)) = 0 or length(trim(p_title)) = 0 or length(trim(p_content)) = 0 then
    raise exception 'Version, title and content are required.';
  end if;

  update public.legal_documents
     set is_current = false
   where doc_type = p_doc_type and is_current = true;

  insert into public.legal_documents (doc_type, version, title, content, is_current, published_at)
  values (p_doc_type, trim(p_version), trim(p_title), p_content, true, now())
  returning * into v_doc;
  return v_doc;
end;
$$;
revoke all on function public.admin_publish_legal_document(text, text, text, text) from public, anon;
grant execute on function public.admin_publish_legal_document(text, text, text, text) to authenticated;

create or replace function public.admin_revenue_kobo(p_from timestamptz, p_to timestamptz)
returns bigint
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_total bigint;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;
  select coalesce(sum(amount_kobo), 0)::bigint into v_total
    from public.payments
   where status = 'success'
     and paid_at >= p_from
     and paid_at < p_to;
  return v_total;
end;
$$;
revoke all on function public.admin_revenue_kobo(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_revenue_kobo(timestamptz, timestamptz) to authenticated;

-- Permit authenticated admins to requeue failed outbox rows under RLS.
create policy "email_outbox: admins retry"
  on public.email_outbox for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());
grant update on public.email_outbox to authenticated;
