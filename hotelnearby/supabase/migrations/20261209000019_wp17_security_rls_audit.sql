-- WP17: enforce RLS on every ordinary table in the public schema, including future tables
-- that were introduced without an explicit RLS statement in their original migration.
do $$
declare
  row record;
begin
  for row in
    select schemaname, tablename
    from pg_catalog.pg_tables
    where schemaname = 'public' and not rowsecurity
  loop
    execute format('alter table %I.%I enable row level security', row.schemaname, row.tablename);
  end loop;
end;
$$;

-- Service-role-only audit surface used by the disposable database security suite.
create or replace function public.audit_public_table_rls()
returns table(table_name text, row_security boolean)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select t.tablename::text, t.rowsecurity
  from pg_catalog.pg_tables as t
  where t.schemaname = 'public'
  order by t.tablename;
$$;

revoke all on function public.audit_public_table_rls() from public, anon, authenticated;
grant execute on function public.audit_public_table_rls() to service_role;
