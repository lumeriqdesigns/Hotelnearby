-- WP18: persist Paystack refund lifecycle updates on the original payment row.
-- The payment remains a successful charge; refund_status records the separate reversal lifecycle.
alter table public.payments
  add column if not exists refund_status text
    check (refund_status is null or refund_status in ('pending', 'processing', 'needs-attention', 'failed', 'processed')),
  add column if not exists refund_amount_kobo integer
    check (refund_amount_kobo is null or refund_amount_kobo >= 0),
  add column if not exists refund_reference text,
  add column if not exists refunded_at timestamptz;

create index if not exists payments_refund_status_idx
  on public.payments (refund_status)
  where refund_status is not null;

comment on column public.payments.refund_status is 'Latest Paystack refund lifecycle status; separate from the original charge status.';
comment on column public.payments.refund_amount_kobo is 'Latest Paystack refund amount in kobo; this release records one refund lifecycle per payment row.';

-- Report net collected revenue after successfully processed refunds.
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
  select coalesce(sum(amount_kobo - case
    when refund_status = 'processed' then coalesce(refund_amount_kobo, 0)
    else 0
  end), 0)::bigint into v_total
    from public.payments
   where status = 'success'
     and paid_at >= p_from
     and paid_at < p_to;
  return v_total;
end;
$$;
revoke all on function public.admin_revenue_kobo(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_revenue_kobo(timestamptz, timestamptz) to authenticated;
