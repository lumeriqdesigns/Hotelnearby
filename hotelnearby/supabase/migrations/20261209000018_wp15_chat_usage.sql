-- WP15: aggregate chat request counts only. No prompts, replies, IPs, or session identifiers are stored.
create table public.chat_usage_daily (
  usage_date date primary key default (now() at time zone 'utc')::date,
  request_count bigint not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now()
);

alter table public.chat_usage_daily enable row level security;
revoke all on public.chat_usage_daily from anon, authenticated;

create or replace function public.record_chat_request()
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.chat_usage_daily (usage_date, request_count, updated_at)
  values ((now() at time zone 'utc')::date, 1, now())
  on conflict (usage_date) do update
    set request_count = public.chat_usage_daily.request_count + 1,
        updated_at = now();
$$;

revoke all on function public.record_chat_request() from public, anon, authenticated;
grant execute on function public.record_chat_request() to service_role;
