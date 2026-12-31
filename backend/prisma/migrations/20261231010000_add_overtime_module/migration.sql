-- Overtime was part of the Time & Attendance module. Every role that had attendance gets the new
-- overtime module, so no one loses access. Full-access ('*') roles already include it.
update public.app_roles
set allowed_modules = array_append(allowed_modules, 'overtime'), updated_at = now()
where not ('*' = any(allowed_modules))
  and not ('overtime' = any(allowed_modules))
  and exists (select 1 from unnest(allowed_modules) as entry where entry = 'attendance' or entry like 'attendance:%');

-- The permission matrix keeps its own copy of the same grants.
insert into public.role_permissions (role_id, permission)
select distinct role_id, 'overtime'
from public.role_permissions
where permission = 'attendance' or permission like 'attendance:%'
on conflict (role_id, permission) do nothing;
