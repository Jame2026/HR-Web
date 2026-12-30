-- The application reaches the database only through the backend (the connection role,
-- plus `rbac_api` for role administration). Supabase's `anon` and `authenticated` roles
-- are not used, so any access they hold is exposure through the database REST API.
-- RLS policies are deliberately left in place.

do $$
declare
  api_role text;
  target record;
begin
  foreach api_role in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = api_role) then
      execute format('revoke all on all tables in schema public from %I', api_role);
      execute format('revoke all on all sequences in schema public from %I', api_role);
      execute format('alter default privileges in schema public revoke all on tables from %I', api_role);
      execute format('alter default privileges in schema public revoke all on sequences from %I', api_role);
    end if;
  end loop;

  -- SECURITY DEFINER functions bypass RLS and are executable by PUBLIC unless revoked.
  -- Only functions that change data or reveal accounts and are not used by any policy
  -- are listed. Explicit grants (such as `rbac_api`) are kept.
  for target in
    select p.oid::regprocedure as signature
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'update_role_permissions', 'create_announcement_notifications', 'get_user_account_status',
        'check_rate_limit', 'cleanup_expired_otps', 'cleanup_stale_rate_limits'
      )
  loop
    execute format('revoke execute on function %s from public', target.signature);
    foreach api_role in array array['anon', 'authenticated'] loop
      if exists (select 1 from pg_roles where rolname = api_role) then
        execute format('revoke execute on function %s from %I', target.signature, api_role);
      end if;
    end loop;
  end loop;
end $$;
