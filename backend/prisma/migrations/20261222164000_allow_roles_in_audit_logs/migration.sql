-- Add 'roles' to audit_logs_module_check so role creation, updates, and
-- deletions succeed alongside the rbac_api_audit_insert RLS policy
-- (which requires module = 'roles').
alter table public.audit_logs drop constraint if exists audit_logs_module_check;
alter table public.audit_logs add constraint audit_logs_module_check
  check (module = any (array[
    'hire','leave','payroll','onboarding','employees','offboard','it','finance',
    'benefits','tools','unity','branches','settings','meeting_rooms','documents',
    'attendance','performance','announcements','disciplinary','tasks','shifts','reports',
    'roles'
  ]));

-- Prisma's audit_logs.create() uses INSERT ... RETURNING, which requires SELECT
-- privilege + a matching RLS policy for rbac_api on inserted 'roles' entries.
grant select on public.audit_logs to rbac_api;
drop policy if exists rbac_api_audit_select on public.audit_logs;
create policy rbac_api_audit_select on public.audit_logs for select to rbac_api
  using (module = 'roles' and public.rbac_is_role_manager());
