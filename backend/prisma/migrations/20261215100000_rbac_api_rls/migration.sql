-- Database-enforced RLS for the Express role-management API.
--
-- The API connects as `postgres`, which bypasses RLS, so the policies written
-- for Supabase's `authenticated` role never applied to it. Role-management
-- queries now run inside a transaction that does `SET LOCAL ROLE rbac_api`
-- and sets `request.jwt.claims` to the caller, so these policies are a real
-- backstop: a bug in the controller can no longer let a non-admin write roles.
--
-- The policies mirror admin-roles.controller.ts / role-grant-policy.ts:
--   global admin  = assignment's role has no branch and is_admin or '*' module
--   branch admin  = role has a branch and is_admin or a branch-admin name
--   reads         = global or branch admin; writes = global admin only
--   locked role   = is_admin with no branch (Super Admin): never edited or
--                   deleted through the API, matching update_role_permissions().
-- Only role assignments grant access; the employee job title never does.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'rbac_api') then
    create role rbac_api nologin nobypassrls;
  end if;
end $$;

grant rbac_api to current_user;

create or replace function public.rbac_caller_role()
returns setof public.app_roles
language sql
stable
security definer
set search_path = public
as $$
  select ar.*
  from user_role_assignments ura
  join app_roles ar on ar.id = ura.role_id
  where ura.deleted_at is null
    and (ura.user_id = auth.uid() or lower(ura.email) = lower(auth.jwt() ->> 'email'))
  order by ura.updated_at desc
  limit 1;
$$;

create or replace function public.rbac_is_global_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.rbac_caller_role() r
    where r.branch_id is null and (coalesce(r.is_admin, false) or '*' = any(r.allowed_modules))
  );
$$;

create or replace function public.rbac_is_branch_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.rbac_caller_role() r
    where r.branch_id is not null
      and (coalesce(r.is_admin, false) or r.name ~* '(branch\s*admin|bu\s*ceo|bu\s+.*admin)')
  );
$$;

create or replace function public.rbac_is_role_manager()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.rbac_is_global_admin() or public.rbac_is_branch_admin();
$$;

create or replace function public.rbac_caller_branch_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select r.branch_id from public.rbac_caller_role() r;
$$;

create or replace function public.rbac_role_is_locked(p_role_id bigint)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from app_roles where id = p_role_id and coalesce(is_admin, false) and branch_id is null
  );
$$;

create or replace function public.rbac_email_in_caller_branch(p_email text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from employees e
    where e.deleted_at is null
      and e.branch_id = public.rbac_caller_branch_id()
      and e.email is not null
      and lower(e.email) = lower(p_email)
  );
$$;

grant usage on schema public, auth to rbac_api;
grant execute on function auth.uid(), auth.jwt() to rbac_api;
grant execute on function
  public.rbac_caller_role(), public.rbac_is_global_admin(), public.rbac_is_branch_admin(),
  public.rbac_is_role_manager(), public.rbac_caller_branch_id(), public.rbac_role_is_locked(bigint),
  public.rbac_email_in_caller_branch(text),
  public.update_role_permissions(bigint, jsonb, jsonb, text, text)
to rbac_api;

grant select, insert, update, delete on public.app_roles to rbac_api;
grant select, insert, delete on public.role_permissions to rbac_api;
grant select on public.user_role_assignments to rbac_api;
grant select, update on public.password_reset_requests to rbac_api;
grant insert on public.audit_logs to rbac_api;

do $$
declare
  seq text := pg_get_serial_sequence('public.app_roles', 'id');
begin
  if seq is not null then
    execute format('grant usage on sequence %s to rbac_api', seq);
  end if;
end $$;

alter table public.app_roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_role_assignments enable row level security;
alter table public.password_reset_requests enable row level security;
alter table public.audit_logs enable row level security;

-- app_roles
drop policy if exists rbac_api_app_roles_select on public.app_roles;
create policy rbac_api_app_roles_select on public.app_roles for select to rbac_api
  using (public.rbac_is_role_manager());

drop policy if exists rbac_api_app_roles_insert on public.app_roles;
create policy rbac_api_app_roles_insert on public.app_roles for insert to rbac_api
  with check (public.rbac_is_global_admin());

drop policy if exists rbac_api_app_roles_update on public.app_roles;
create policy rbac_api_app_roles_update on public.app_roles for update to rbac_api
  using (public.rbac_is_global_admin() and not (coalesce(is_admin, false) and branch_id is null))
  with check (public.rbac_is_global_admin() and not (coalesce(is_admin, false) and branch_id is null));

drop policy if exists rbac_api_app_roles_delete on public.app_roles;
create policy rbac_api_app_roles_delete on public.app_roles for delete to rbac_api
  using (public.rbac_is_global_admin() and not (coalesce(is_admin, false) and branch_id is null));

-- role_permissions
drop policy if exists rbac_api_role_permissions_select on public.role_permissions;
create policy rbac_api_role_permissions_select on public.role_permissions for select to rbac_api
  using (public.rbac_is_role_manager());

drop policy if exists rbac_api_role_permissions_insert on public.role_permissions;
create policy rbac_api_role_permissions_insert on public.role_permissions for insert to rbac_api
  with check (public.rbac_is_global_admin() and not public.rbac_role_is_locked(role_id));

drop policy if exists rbac_api_role_permissions_delete on public.role_permissions;
create policy rbac_api_role_permissions_delete on public.role_permissions for delete to rbac_api
  using (public.rbac_is_global_admin() and not public.rbac_role_is_locked(role_id));

-- user_role_assignments (read-only through the API role)
drop policy if exists rbac_api_ura_select on public.user_role_assignments;
create policy rbac_api_ura_select on public.user_role_assignments for select to rbac_api
  using (
    public.rbac_is_global_admin()
    or user_id = auth.uid()
    or (
      public.rbac_is_branch_admin()
      and (
        exists (select 1 from app_roles ar where ar.id = role_id and ar.branch_id = public.rbac_caller_branch_id())
        or public.rbac_email_in_caller_branch(email)
      )
    )
  );

-- password_reset_requests
drop policy if exists rbac_api_password_reset_select on public.password_reset_requests;
create policy rbac_api_password_reset_select on public.password_reset_requests for select to rbac_api
  using (public.rbac_is_role_manager());

drop policy if exists rbac_api_password_reset_update on public.password_reset_requests;
create policy rbac_api_password_reset_update on public.password_reset_requests for update to rbac_api
  using (public.rbac_is_role_manager())
  with check (public.rbac_is_role_manager());

-- audit_logs: the API role may only append its own role-management entries.
drop policy if exists rbac_api_audit_insert on public.audit_logs;
create policy rbac_api_audit_insert on public.audit_logs for insert to rbac_api
  with check (module = 'roles' and public.rbac_is_role_manager());
