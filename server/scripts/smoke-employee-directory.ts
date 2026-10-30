/**
 * Temporary HTTP smoke test for employee list/directory/detail field projection and create access.
 * Needs a scratch DB built from the full Prisma schema (see docs/MIGRATION_WORK_SPLIT.md):
 * SMOKE_DATABASE_URL, SMOKE_ALLOW_SCHEMA_CHANGES=1. It inserts and deletes its own rows.
 */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') {
  throw new Error('Set SMOKE_DATABASE_URL to an isolated scratch database and SMOKE_ALLOW_SCHEMA_CHANGES=1');
}
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DIRECT_URL || process.env.SMOKE_DATABASE_URL;

const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { employeeRoutes } = await import('../routes/employee.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');

const HR = '11111111-1111-4111-8111-111111111111';
const STAFF = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const BRANCH = '66666666-6666-4666-8666-666666666666';
const OTHER_BRANCH = '77777777-7777-4777-8777-777777777777';
const SID = { hr: '55555555-5555-4555-8555-555555555551', staff: '55555555-5555-4555-8555-555555555552' };

let failures = 0;
function check(name: string, cond: unknown, extra?: unknown) {
  if (cond) console.log(`ok   - ${name}`);
  else { failures++; console.log(`FAIL - ${name}`, extra ?? ''); }
}

const existing = await prisma.employees.count();
if (existing !== 0) {
  await prisma.$disconnect();
  throw new Error('Smoke test requires a scratch database with an empty employees table');
}
await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name, location) VALUES ('${BRANCH}', 'Main', ''), ('${OTHER_BRANCH}', 'Other', '')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, branch_id, employee_code, basic_salary, national_id_number, bank_accounts, phone) VALUES
  ('${HR}', 'Hana', 'HR', 'hr@test.local', '${BRANCH}', 'E1', 2000, 'N-HR', '[{"number":"111"}]', '011'),
  ('${STAFF}', 'Sam', 'Staff', 'staff@test.local', '${BRANCH}', 'E2', 900, 'N-ST', '[{"number":"222"}]', '012'),
  ('${OTHER}', 'Oli', 'Other', 'other@test.local', '${OTHER_BRANCH}', 'E3', 950, 'N-OT', '[{"number":"333"}]', '013')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, name, branch_id, allowed_modules) VALUES (901, 'Branch HR', '${BRANCH}', '{employees}'), (902, 'Staff', null, '{dashboard}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${HR}', 'hr@test.local', 901), ('${STAFF}', 'staff@test.local', 902)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${SID.hr}', '${HR}', 'h', now() + interval '1 hour'), ('${SID.staff}', '${STAFF}', 's', now() + interval '1 hour')`);

const app = express();
app.use(express.json());
app.use('/employees', employeeRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}/employees`;
const tokens = {
  hr: await tokenService.signAccessToken({ id: HR, email: 'hr@test.local' }, SID.hr),
  staff: await tokenService.signAccessToken({ id: STAFF, email: 'staff@test.local' }, SID.staff),
};
async function call(method: string, path: string, token: string, body?: object) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() as { data?: any } };
}
const byId = (rows: any[], id: string) => rows.find((row) => row.id === id) || {};

try {
  const staffDir = await call('GET', '/directory', tokens.staff);
  const rows = staffDir.body.data || [];
  check('staff directory still lists everyone (basic fields)', staffDir.status === 200 && rows.length === 3, rows.length);
  check('staff sees no salary, ID or bank data for colleagues', !('basic_salary' in byId(rows, HR)) && !('national_id_number' in byId(rows, HR)) && !('bank_accounts' in byId(rows, OTHER)) && !('phone' in byId(rows, HR)), byId(rows, HR));
  check('staff sees their own full record', byId(rows, STAFF).national_id_number === 'N-ST', byId(rows, STAFF));
  check('directory keeps lookup fields', byId(rows, HR).employee_code === 'E1' && byId(rows, HR).branches?.name === 'Main', byId(rows, HR));

  const hrDir = (await call('GET', '/directory', tokens.hr)).body.data || [];
  check('branch HR sees full records in own branch', byId(hrDir, STAFF).national_id_number === 'N-ST' && byId(hrDir, STAFF).basic_salary !== undefined, byId(hrDir, STAFF));
  check('branch HR sees only basic fields for another branch', !('national_id_number' in byId(hrDir, OTHER)), byId(hrDir, OTHER));

  const staffDetail = await call('GET', `/${HR}`, tokens.staff);
  check('staff detail view of a colleague hides sensitive fields', staffDetail.status === 200 && !('basic_salary' in (staffDetail.body.data || {})), staffDetail.body.data);
  const staffAfterHr = await call('GET', '/directory', tokens.staff);
  check('no cached full response leaks to staff after HR request', !('national_id_number' in byId(staffAfterHr.body.data || [], OTHER)));
  const list = await call('GET', '/?limit=10', tokens.staff);
  const items = (list.body as any).data?.items || (list.body as any).data || [];
  check('paginated list hides sensitive fields', list.status === 200 && Array.isArray(items) && items.every((row: any) => row.id === STAFF || !('basic_salary' in row)), list.body);

  const staffCreate = await call('POST', '/', tokens.staff, { employeeCode: 'E9', firstName: 'X', lastName: 'Y', branchId: BRANCH });
  check('staff cannot create employees', staffCreate.status === 403, staffCreate.body);
  const crossCreate = await call('POST', '/', tokens.hr, { employeeCode: 'E8', firstName: 'X', lastName: 'Y', branchId: OTHER_BRANCH });
  check('branch HR cannot create employees in another branch', crossCreate.status === 403, crossCreate.body);
  const staffStatus = await call('PATCH', `/${STAFF}/status`, tokens.staff, { status: 'suspended' });
  check('staff cannot change their own status without the employees module', staffStatus.status === 403, staffStatus.body);
  const crossStatus = await call('PATCH', `/${OTHER}/status`, tokens.hr, { status: 'suspended' });
  check('branch HR cannot change another branch status', crossStatus.status === 403, crossStatus.body);
  const invalidStatus = await call('PATCH', `/${STAFF}/status`, tokens.hr, { status: 'invalid' });
  check('invalid status is rejected', invalidStatus.status === 400, invalidStatus.body);
  const hrStatus = await call('PATCH', `/${STAFF}/status`, tokens.hr, { status: 'suspended' });
  check('branch HR can change status in their branch', hrStatus.status === 200, hrStatus.body);
  const updated = await prisma.employees.findUnique({ where: { id: STAFF }, select: { status: true } });
  const audit = await prisma.audit_logs.findFirst({ where: { entity_type: 'employee', entity_id: STAFF, module: 'employees' } });
  check('status and audit log are persisted', updated?.status === 'suspended' && Boolean(audit));
} finally {
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee', entity_id: { in: [HR, STAFF, OTHER] } } });
  await prisma.$executeRawUnsafe(`DELETE FROM public.user_sessions WHERE id IN ('${SID.hr}', '${SID.staff}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.user_role_assignments WHERE role_id IN (901, 902)`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.app_roles WHERE id IN (901, 902)`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.employees WHERE id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.branches WHERE id IN ('${BRANCH}', '${OTHER_BRANCH}')`);
  await prisma.$disconnect();
  server.close();
}
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
