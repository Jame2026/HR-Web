-- Applied by scripts/install-new-database.mjs before schema.sql (new, empty databases only).

create extension if not exists btree_gist with schema public;

-- Roles named by the grants and row-level security policies in schema.sql.
do $$
declare role_name text;
begin
  foreach role_name in array array['anon', 'authenticated', 'service_role'] loop
    if not exists (select 1 from pg_roles where rolname = role_name) then
      execute format('create role %I nologin', role_name);
    end if;
  end loop;
  if not exists (select 1 from pg_roles where rolname = 'rbac_api') then
    create role rbac_api nologin nobypassrls;
  end if;
  if not pg_has_role(current_user, 'rbac_api', 'member') then
    grant rbac_api to current_user;
  end if;
end $$;
