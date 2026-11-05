/** Run only against a fresh isolated scratch database. */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') throw new Error('An isolated scratch database is required');
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DATABASE_URL;
const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { referenceRoutes } = await import('../routes/system/reference.routes.js');
const { organizationRoutes } = await import('../routes/organization/organization.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');
const { cacheService } = await import('../services/cache.service.js');
const counts = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`;
if (Number(counts[0].count)) throw new Error('Scratch database must have no public tables');
await prisma.$executeRawUnsafe(`CREATE TABLE public.employees (id uuid PRIMARY KEY, email text, role text, first_name text NOT NULL DEFAULT 'Smoke', last_name text NOT NULL DEFAULT 'User', department text, avatar_url text, branch_id uuid, deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.app_roles (id bigserial PRIMARY KEY, branch_id uuid, is_admin boolean NOT NULL DEFAULT false, allowed_modules text[] NOT NULL DEFAULT '{}')`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_role_assignments (id bigserial PRIMARY KEY, user_id uuid, email text NOT NULL, role_id bigint REFERENCES public.app_roles(id), deleted_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_sessions (id uuid PRIMARY KEY, user_id uuid NOT NULL, refresh_token_hash varchar(128) NOT NULL, expires_at timestamptz NOT NULL, revoked_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.divisions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), branch_id uuid, name text NOT NULL, code text, head_of_division_id uuid, head_of_division_name text, sort_order integer NOT NULL DEFAULT 0, status text NOT NULL DEFAULT 'active', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.departments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), branch_id uuid, name text NOT NULL, parent_department_id uuid, parent_department_name text, head_of_department_id uuid, head_of_department_name text, sort_order integer NOT NULL DEFAULT 0, status text NOT NULL DEFAULT 'active', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.positions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), branch_id uuid, name text NOT NULL, tax_position text, status text NOT NULL DEFAULT 'active', sort_order integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.employee_types (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), branch_id uuid, name text NOT NULL, remark text, status text NOT NULL DEFAULT 'active', sort_order integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.contract_types (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), branch_id uuid, name text NOT NULL, term text NOT NULL DEFAULT 'None', period_months integer, alert_days_before integer NOT NULL DEFAULT 30, template_name text, status text NOT NULL DEFAULT 'active', sort_order integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.employee_levels (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), branch_id uuid, name text NOT NULL, remark text, status text NOT NULL DEFAULT 'active', sort_order integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.audit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), module text NOT NULL, action text NOT NULL, entity_type text, entity_id uuid, actor_name text, actor_role text, description text, metadata jsonb DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), branch_id uuid)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.unity_apps (id bigserial PRIMARY KEY, name text NOT NULL, description text, category text, icon text, color text, integration_url text, docs_url text, status text NOT NULL DEFAULT 'active', version text, vendor text, monthly_cost numeric(10,2), created_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz, deleted_by text)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.app_access (id bigserial PRIMARY KEY, app_id bigint NOT NULL REFERENCES public.unity_apps(id), employee_id uuid NOT NULL REFERENCES public.employees(id), access_level text DEFAULT 'user', granted_at timestamptz NOT NULL DEFAULT now(), granted_by text, is_active boolean NOT NULL DEFAULT true)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.app_usage_logs (id bigserial PRIMARY KEY, app_id bigint NOT NULL REFERENCES public.unity_apps(id), employee_id uuid REFERENCES public.employees(id), action text, duration_minutes integer, logged_at timestamptz NOT NULL DEFAULT now())`);
const global = '11111111-1111-4111-8111-111111111111';
const branchUser = '22222222-2222-4222-8222-222222222222';
const staff = '33333333-3333-4333-8333-333333333333';
const branch = '44444444-4444-4444-8444-444444444444';
const globalSession = '55555555-5555-4555-8555-555555555551';
const branchSession = '55555555-5555-4555-8555-555555555552';
const staffSession = '55555555-5555-4555-8555-555555555553';
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id,email,role,branch_id) VALUES ('${global}','global@test.local','STAFF','${branch}'), ('${branchUser}','branch@test.local','STAFF','${branch}'), ('${staff}','staff@test.local','STAFF','${branch}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id,branch_id,allowed_modules) VALUES (1,null,'{branches,unity-apps}'), (2,'${branch}','{branches,unity-apps}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id,email,role_id) VALUES ('${global}','global@test.local',1), ('${branchUser}','branch@test.local',2)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id,user_id,refresh_token_hash,expires_at) VALUES ('${globalSession}','${global}','g',now()+interval '1 hour'), ('${branchSession}','${branchUser}','b',now()+interval '1 hour'), ('${staffSession}','${staff}','s',now()+interval '1 hour')`);
const app = express();
app.use(express.json());
app.use('/organization', organizationRoutes);
app.use('/reference', referenceRoutes);
app.use(errorHandler);
const listener = await new Promise<import('http').Server>((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const address = listener.address();
if (!address || typeof address === 'string') throw new Error('Could not determine test port');
const base = `http://127.0.0.1:${address.port}/organization/divisions`;
const departmentsBase = `http://127.0.0.1:${address.port}/organization/departments`;
const positionsBase = `http://127.0.0.1:${address.port}/organization/positions`;
const tokens = {
  global: await tokenService.signAccessToken({ id: global, email: 'global@test.local' }, globalSession),
  branch: await tokenService.signAccessToken({ id: branchUser, email: 'branch@test.local' }, branchSession),
  staff: await tokenService.signAccessToken({ id: staff, email: 'staff@test.local' }, staffSession),
};
let failures = 0;
function check(label: string, ok: boolean) { if (ok) console.log(`ok - ${label}`); else { failures++; console.error(`FAIL - ${label}`); } }
async function call(method: string, path: string, token: string, body?: object, endpoint = base) {
  const response = await fetch(`${endpoint}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, body: await response.json() as { data?: { id?: string; status?: string } } };
}
try {
  const payload = { name: 'Smoke Division', code: null, head_of_division_id: null, head_of_division_name: null, status: 'active' };
  check('staff cannot create divisions', (await call('POST', '', tokens.staff, payload)).status === 403);
  check('branch role cannot create company divisions', (await call('POST', '', tokens.branch, payload)).status === 403);
  check('unknown fields are rejected', (await call('POST', '', tokens.global, { ...payload, branch_id: branch })).status === 400);
  cacheService.set('ref:divisions:all', ['stale']); cacheService.set('http:divisions', ['stale']);
  const created = await call('POST', '', tokens.global, payload);
  const id = created.body.data?.id;
  check('company-wide role can create a division', created.status === 201 && Boolean(id));
  check('division caches are invalidated', cacheService.get('ref:divisions:all') === null && cacheService.get('http:divisions') === null);
  if (id) {
    check('branch role cannot update a division', (await call('PATCH', `/${id}`, tokens.branch, { status: 'disabled' })).status === 403);
    check('company-wide role can update a division', (await call('PATCH', `/${id}`, tokens.global, { status: 'disabled' })).body.data?.status === 'disabled');
    check('company-wide role can soft-delete a division', (await call('DELETE', `/${id}`, tokens.global)).status === 200 && Boolean((await prisma.divisions.findUnique({ where: { id } }))?.deleted_at));
    check('deleted divisions cannot be updated', (await call('PATCH', `/${id}`, tokens.global, { status: 'active' })).status === 404);
    check('writes are audited', await prisma.audit_logs.count({ where: { entity_type: 'division', entity_id: id } }) === 3);
  }
  const department = { name: 'Smoke Department', parent_department_id: null, parent_department_name: null, head_of_department_id: null, head_of_department_name: null, sort_order: 1, status: 'active' };
  check('staff cannot create departments', (await call('POST', '', tokens.staff, department, departmentsBase)).status === 403);
  check('unknown department fields are rejected', (await call('POST', '', tokens.global, { ...department, branch_id: branch }, departmentsBase)).status === 400);
  cacheService.set('ref:departments:all', ['stale']);
  const createdDepartment = await call('POST', '', tokens.global, department, departmentsBase);
  const departmentId = createdDepartment.body.data?.id;
  check('company-wide role can create departments', createdDepartment.status === 201 && Boolean(departmentId));
  check('department cache is invalidated', cacheService.get('ref:departments:all') === null);
  if (departmentId) {
    check('department cannot be its own parent', (await call('PATCH', `/${departmentId}`, tokens.global, { parent_department_id: departmentId }, departmentsBase)).status === 400);
    check('company-wide role can update departments', (await call('PATCH', `/${departmentId}`, tokens.global, { status: 'disabled' }, departmentsBase)).body.data?.status === 'disabled');
    check('company-wide role can soft-delete departments', (await call('DELETE', `/${departmentId}`, tokens.global, undefined, departmentsBase)).status === 200 && Boolean((await prisma.departments.findUnique({ where: { id: departmentId } }))?.deleted_at));
    check('department writes are audited', await prisma.audit_logs.count({ where: { entity_type: 'department', entity_id: departmentId } }) === 3);
  }
  const position = { name: 'Smoke Position', tax_position: null, status: 'active', sort_order: 1 };
  check('staff cannot create positions', (await call('POST', '', tokens.staff, position, positionsBase)).status === 403);
  const createdPosition = await call('POST', '', tokens.global, position, positionsBase);
  const positionId = createdPosition.body.data?.id;
  check('company-wide role can create positions', createdPosition.status === 201 && Boolean(positionId));
  if (positionId) {
    check('position endpoint rejects unexpected fields', (await call('PATCH', `/${positionId}`, tokens.global, { branch_id: branch }, positionsBase)).status === 400);
    check('company-wide role can update positions', (await call('PATCH', `/${positionId}`, tokens.global, { status: 'disabled' }, positionsBase)).body.data?.status === 'disabled');
  }
  const imported = await call('POST', '/bulk', tokens.global, { positions: [{ ...position, name: 'Imported Position' }] }, positionsBase);
  const importedId = Array.isArray(imported.body.data) ? (imported.body.data[0] as { id?: string })?.id : undefined;
  check('company-wide role can import positions', imported.status === 201 && Boolean(importedId));
  if (positionId && importedId) {
    check('bulk position deletion soft-deletes every requested row', (await call('POST', '/bulk-delete', tokens.global, { ids: [positionId, importedId] }, positionsBase)).status === 200 && Boolean((await prisma.positions.findUnique({ where: { id: positionId } }))?.deleted_at) && Boolean((await prisma.positions.findUnique({ where: { id: importedId } }))?.deleted_at));
    check('position mutations write audit records', await prisma.audit_logs.count({ where: { entity_type: 'position', entity_id: { in: [positionId, importedId] } } }) === 5);
  }
  const typesBase = positionsBase.replace('/positions', '/employee-types');
  const employeeType = { name: 'Smoke employee type', status: 'active', sort_order: 1 };
  check('branch role cannot create employee types', (await call('POST', '', tokens.branch, employeeType, typesBase)).status === 403);
  check('unknown employee type fields are rejected', (await call('POST', '', tokens.global, { ...employeeType, branch_id: branch }, typesBase)).status === 400);
  const createdType = await call('POST', '', tokens.global, employeeType, typesBase);
  const typeId = createdType.body.data?.id;
  check('company role can create employee types', createdType.status === 201 && Boolean(typeId));
  if (typeId) {
    cacheService.set('ref:employee-types:all', ['stale']);
    check('company role can update employee types', (await call('PATCH', `/${typeId}`, tokens.global, { status: 'disabled' }, typesBase)).body.data?.status === 'disabled');
    check('employee type cache invalidated', cacheService.get('ref:employee-types:all') === null);
    check('staff cannot delete employee types', (await call('DELETE', `/${typeId}`, tokens.staff, undefined, typesBase)).status === 403);
    check('company role can soft-delete employee types', (await call('DELETE', `/${typeId}`, tokens.global, undefined, typesBase)).status === 200 && Boolean((await prisma.employee_types.findUnique({ where: { id: typeId } }))?.deleted_at));
    check('deleted employee types cannot be updated', (await call('PATCH', `/${typeId}`, tokens.global, { status: 'active' }, typesBase)).status === 404);
    check('employee type writes audited', await prisma.audit_logs.count({ where: { entity_type: 'employee_type', entity_id: typeId } }) === 3);
  }
  const contractsBase = positionsBase.replace('/positions', '/contract-types');
  const contractType = { name: 'Smoke contract type', term: 'FDC', period_months: 12, alert_days_before: 0, status: 'active', sort_order: 1 };
  check('branch role cannot create contract types', (await call('POST', '', tokens.branch, contractType, contractsBase)).status === 403);
  check('unknown contract type fields are rejected', (await call('POST', '', tokens.global, { ...contractType, branch_id: branch }, contractsBase)).status === 400);
  const createdContract = await call('POST', '', tokens.global, contractType, contractsBase);
  const contractId = createdContract.body.data?.id;
  check('company role can create contract types', createdContract.status === 201 && Boolean(contractId));
  if (contractId) {
    check('fractional contract period is rejected', (await call('PATCH', `/${contractId}`, tokens.global, { period_months: 1.5 }, contractsBase)).status === 400);
    check('unknown contract term is rejected', (await call('PATCH', `/${contractId}`, tokens.global, { term: 'unknown' }, contractsBase)).status === 400);
    const list = await call('GET', '', tokens.global, undefined, contractsBase.replace('/organization/', '/reference/'));
    check('contract reference includes period and zero-day alert', list.status === 200 && Array.isArray(list.body.data) && list.body.data.some((row: { id: string; period_months: number; alert_days_before: number }) => row.id === contractId && row.period_months === 12 && row.alert_days_before === 0));
    cacheService.set('ref:contract-types:all', ['stale']);
    check('company role can update contract types', (await call('PATCH', `/${contractId}`, tokens.global, { status: 'disabled' }, contractsBase)).body.data?.status === 'disabled');
    check('contract type cache invalidated', cacheService.get('ref:contract-types:all') === null);
    check('staff cannot delete contract types', (await call('DELETE', `/${contractId}`, tokens.staff, undefined, contractsBase)).status === 403);
    check('company role can soft-delete contract types', (await call('DELETE', `/${contractId}`, tokens.global, undefined, contractsBase)).status === 200 && Boolean((await prisma.contract_types.findUnique({ where: { id: contractId } }))?.deleted_at));
    check('deleted contract types cannot be updated', (await call('PATCH', `/${contractId}`, tokens.global, { status: 'active' }, contractsBase)).status === 404);
    check('contract type writes audited', await prisma.audit_logs.count({ where: { entity_type: 'contract_type', entity_id: contractId } }) === 3);
  }
  const levelsBase = positionsBase.replace('/positions', '/employee-levels');
  const employeeLevel = { name: 'Smoke employee level', remark: 'Initial remark', status: 'active', sort_order: 1 };
  check('branch role cannot create employee levels', (await call('POST', '', tokens.branch, employeeLevel, levelsBase)).status === 403);
  check('unknown employee level fields are rejected', (await call('POST', '', tokens.global, { ...employeeLevel, branch_id: branch }, levelsBase)).status === 400);
  const createdLevel = await call('POST', '', tokens.global, employeeLevel, levelsBase);
  const levelId = createdLevel.body.data?.id;
  check('company role can create employee levels', createdLevel.status === 201 && Boolean(levelId));
  if (levelId) {
    check('employee level remark persisted', (await prisma.employee_levels.findUnique({ where: { id: levelId } }))?.remark === 'Initial remark');
    check('empty employee level update rejected', (await call('PATCH', `/${levelId}`, tokens.global, {}, levelsBase)).status === 400);
    const list = await call('GET', '', tokens.global, undefined, levelsBase.replace('/organization/', '/reference/'));
    check('reference list includes the remark', list.status === 200 && Array.isArray(list.body.data) && list.body.data.some((row: { id: string; remark: string }) => row.id === levelId && row.remark === 'Initial remark'));
    cacheService.set('ref:employee-levels:all', ['stale']);
    check('company role can update employee levels', (await call('PATCH', `/${levelId}`, tokens.global, { status: 'disabled' }, levelsBase)).body.data?.status === 'disabled');
    check('employee level cache invalidated', cacheService.get('ref:employee-levels:all') === null);
    check('staff cannot delete employee levels', (await call('DELETE', `/${levelId}`, tokens.staff, undefined, levelsBase)).status === 403);
    check('company role can soft-delete employee levels', (await call('DELETE', `/${levelId}`, tokens.global, undefined, levelsBase)).status === 200 && Boolean((await prisma.employee_levels.findUnique({ where: { id: levelId } }))?.deleted_at));
    check('deleted employee levels cannot be updated', (await call('PATCH', `/${levelId}`, tokens.global, { status: 'active' }, levelsBase)).status === 404);
    check('employee level writes audited', await prisma.audit_logs.count({ where: { entity_type: 'employee_level', entity_id: levelId } }) === 3);
  }
  // The shared guard also scopes non-admin module roles by their employee branch.
  await prisma.app_roles.updateMany({ where: { id: 1 }, data: { is_admin: true } });
  const outsider = '99999999-9999-4999-8999-999999999999';
  await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id,first_name,last_name,email,branch_id) VALUES ('${outsider}','Other','Branch','other@test.local','88888888-8888-4888-8888-888888888888')`);
  await prisma.$executeRawUnsafe(`INSERT INTO public.unity_apps (id,name,monthly_cost,deleted_at) VALUES (1,'Visible',12.50,null),(2,'Deleted',20,now())`);
  await prisma.$executeRawUnsafe(`INSERT INTO public.app_access (app_id,employee_id,is_active) VALUES (1,'${branchUser}',true),(1,'${outsider}',true),(2,'${branchUser}',true),(1,'${branchUser}',false)`);
  await prisma.$executeRawUnsafe(`INSERT INTO public.app_usage_logs (app_id,employee_id) VALUES (1,'${branchUser}'),(1,'${outsider}'),(1,null),(2,'${branchUser}')`);
  async function unity(token: string) {
    const response = await fetch(base.replace('/divisions','/unity-apps'), { headers: { Authorization: `Bearer ${token}` } });
    return { status: response.status, body: await response.json() as { data: { apps: Array<{ id: number; monthly_cost: number }>; accesses: Array<{ employee_id: string; employees: Record<string, unknown> }>; usageLogs: Array<{ employee_id: string | null }> } } };
  }
  check('staff without Unity module cannot read app activity', (await unity(tokens.staff)).status === 403);
  const companyUnity = await unity(tokens.global);
  check('Unity list excludes deleted apps and serializes bigint and decimal fields', companyUnity.status === 200 && companyUnity.body.data.apps.length === 1 && companyUnity.body.data.apps[0].id === 1 && companyUnity.body.data.apps[0].monthly_cost === 12.5);
  check('global Unity admin sees all active accesses and visible logs', companyUnity.body.data.accesses.length === 2 && companyUnity.body.data.usageLogs.length === 3);
  const branchUnity = await unity(tokens.branch);
  check('branch Unity role sees only own-branch accesses', branchUnity.status === 200 && branchUnity.body.data.accesses.length === 1 && branchUnity.body.data.accesses[0].employee_id === branchUser);
  check('branch Unity role cannot see other-branch or unattributed activity', branchUnity.body.data.usageLogs.length === 1 && branchUnity.body.data.usageLogs[0].employee_id === branchUser);
  check('Unity employee details contain no email or phone fields', branchUnity.body.data.accesses.every((row) => !('email' in row.employees) && !('phone' in row.employees)));
} finally {
  await new Promise<void>((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
}
if (failures) process.exitCode = 1;
