/**
 * Temporary HTTP smoke test for role-assignment privilege rules (/auth/admin/roles, /auth/admin/invite).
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
const { authRoutes } = await import('../routes/auth/auth.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');

const HR = '11111111-1111-4111-8111-111111111111';
const STAFF = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const BRANCH = '66666666-6666-4666-8666-666666666666';
const OTHER_BRANCH = '77777777-7777-4777-8777-777777777777';
const SID = { hr: '55555555-5555-4555-8555-555555555551', staff: '55555555-5555-4555-8555-555555555552', global: '55555555-5555-4555-8555-555555555553' };
const FIELD = '88888888-8888-4888-8888-888888888888';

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
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, name, branch_id, allowed_modules, is_admin) VALUES (901, 'Branch HR', '${BRANCH}', '{employees}', false), (902, 'Staff', null, '{dashboard}', false), (903, 'Global HR', null, '{employees}', true)`);
const GADMIN = '99999999-9999-4999-8999-999999999999';
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, branch_id, employee_code) VALUES ('${GADMIN}', 'Gia', 'Global', 'global@test.local', null, 'E9')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, name, branch_id, allowed_modules, is_admin) VALUES (921, 'Super Admin', null, '{}', true), (922, 'Branch Admin', '${BRANCH}', '{employees}', false), (923, 'Branch Staff', '${BRANCH}', '{leave}', false), (924, 'Other Staff', '${OTHER_BRANCH}', '{leave}', false)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${HR}', 'hr@test.local', 922), ('${STAFF}', 'staff@test.local', 923), ('${GADMIN}', 'global@test.local', 921), (null, 'other@test.local', 924), ('${OTHER}', 'other@test.local', 903)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${SID.hr}', '${HR}', 'h', now() + interval '1 hour'), ('${SID.staff}', '${STAFF}', 's', now() + interval '1 hour'), ('${SID.global}', '${OTHER}', 'g', now() + interval '1 hour')`);
await prisma.employee_field_settings.create({ data: { id: FIELD, field_key: 'smoke_field', field_label: 'Smoke field' } });

await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('55555555-5555-4555-8555-555555555559', '${GADMIN}', 'sa', now() + interval '1 hour')`);
const app = express();
app.use(express.json());
app.use('/auth', authRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}/auth`;
const tokens = {
  hr: await tokenService.signAccessToken({ id: HR, email: 'hr@test.local' }, SID.hr),
  staff: await tokenService.signAccessToken({ id: STAFF, email: 'staff@test.local' }, SID.staff),
  global: await tokenService.signAccessToken({ id: OTHER, email: 'other@test.local' }, SID.global),
  superAdmin: await tokenService.signAccessToken({ id: GADMIN, email: 'global@test.local' }, '55555555-5555-4555-8555-555555555559'),
};
async function call(method: string, path: string, token: string, body?: object) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() as { data?: any } };
}
const byId = (rows: any[], id: string) => rows.find((row) => row.id === id) || {};

try {
  const role = (body: object, token: string) => call('POST', '/admin/roles', token, body);
  check('staff cannot manage roles', (await role({ action: 'update_role', email: 'other@test.local', roleId: 923 }, tokens.staff)).status === 403);
  const escalate = await role({ action: 'update_role', email: 'staff@test.local', roleId: 921 }, tokens.hr);
  check('branch admin cannot grant a global admin role', escalate.status === 403, escalate.body);
  const self = await role({ action: 'update_role', email: 'hr@test.local', roleId: 923 }, tokens.hr);
  check('branch admin cannot change their own assignment', self.status === 403, self.body);
  const cross = await role({ action: 'update_role', email: 'other@test.local', roleId: 923 }, tokens.hr);
  check('branch admin cannot manage someone in another branch', cross.status === 403, cross.body);
  const otherRole = await role({ action: 'update_role', email: 'staff@test.local', roleId: 924 }, tokens.hr);
  check('branch admin cannot grant another branch role', otherRole.status === 403, otherRole.body);
  const ok = await role({ action: 'update_role', email: 'staff@test.local', roleId: 923, displayName: 'Sam' }, tokens.hr);
  check('branch admin grants own-branch staff role to own-branch employee', ok.status === 200, ok.body);
  const demoteGlobal = await role({ action: 'delete_assignment', email: 'global@test.local' }, tokens.hr);
  check('branch admin cannot remove a global admin', demoteGlobal.status === 403, demoteGlobal.body);
  const forever = await role({ action: 'delete_user_forever', assignmentId: 1 }, tokens.hr);
  check('branch admin cannot permanently delete users', forever.status === 403, forever.body);
  const gSelf = await role({ action: 'delete_assignment', email: 'global@test.local' }, tokens.superAdmin);
  check('global admin cannot remove their own assignment', gSelf.status === 403, gSelf.body);
  const gGrant = await role({ action: 'update_role', email: 'other@test.local', roleId: 922 }, tokens.superAdmin);
  check('global admin can grant any role', gGrant.status === 200, gGrant.body);
  const myRole = await call('GET', '/admin/my-role', tokens.superAdmin);
  check('my-role returns the role (BigInt ids serialized)', myRole.status === 200 && myRole.body.data?.assignment?.app_roles?.id === 921, myRole.body);
  const invite = await call('POST', '/admin/invite', tokens.hr, { email: 'new@test.local', roleId: 921 });
  check('branch admin cannot invite someone as global admin', invite.status === 403, invite.body);
  const star = await call('PATCH', '/admin/app-roles/923', tokens.hr, { allowed_modules: ['*'] });
  check('branch admin cannot give a role * access', star.status === 403, star.body);
  const staffRoles = await call('GET', '/admin/app-roles', tokens.staff);
  check('staff cannot list role definitions', staffRoles.status === 403, staffRoles.body);
  const create = await call('POST', '/admin/app-roles', tokens.hr, { name: 'Sneaky', is_admin: true });
  check('branch admin cannot create roles', create.status === 403, create.body);
  const gEdit = await call('PATCH', '/admin/app-roles/923', tokens.superAdmin, { allowed_modules: ['leave', 'attendance'] });
  check('global admin edits a role permission matrix', gEdit.status === 200 && gEdit.body.data?.allowed_modules?.includes('attendance'), gEdit.body);
  const badField = await call('PATCH', '/admin/app-roles/923', tokens.superAdmin, { id: 1, hacker: true });
  check('unknown and system role fields rejected', badField.status === 400, badField.body);
  const inUse = await call('DELETE', '/admin/app-roles/923', tokens.superAdmin);
  check('a role still assigned cannot be deleted', inUse.status === 400, inUse.body);
  const ownRole = await call('DELETE', '/admin/app-roles/921', tokens.superAdmin);
  check('global admin cannot delete the role they hold', ownRole.status === 403, ownRole.body);
  const hrAssign = await call('GET', '/admin/assignments', tokens.hr);
  const hrEmails = (hrAssign.body.data || []).map((r: any) => r.email);
  check('branch admin lists only own-branch assignments', hrAssign.status === 200 && hrEmails.includes('staff@test.local') && !hrEmails.includes('global@test.local'), hrEmails);
  const assignments = await prisma.$queryRawUnsafe<Array<{ email: string; role_id: bigint | null }>>(`SELECT email, role_id FROM public.user_role_assignments WHERE email IN ('staff@test.local', 'hr@test.local', 'global@test.local')`);
  const byEmail = Object.fromEntries(assignments.map((r) => [r.email, Number(r.role_id)]));
  check('no escalation happened in the database', byEmail['staff@test.local'] === 923 && byEmail['hr@test.local'] === 922 && byEmail['global@test.local'] === 921, byEmail);
} finally {
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee_field_setting', entity_id: FIELD } });
  await prisma.employee_field_settings.deleteMany({ where: { id: FIELD } });
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee', entity_id: { in: [HR, STAFF, OTHER] } } });
  await prisma.$executeRawUnsafe(`DELETE FROM public.user_sessions WHERE id IN ('${SID.hr}', '${SID.staff}', '${SID.global}', '55555555-5555-4555-8555-555555555559')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.user_role_assignments WHERE email IN ('hr@test.local', 'staff@test.local', 'other@test.local', 'global@test.local', 'new@test.local') OR role_id IN (901, 902, 903, 921, 922, 923, 924)`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.app_roles WHERE id IN (901, 902, 903, 921, 922, 923, 924)`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.employees WHERE id IN ('${HR}', '${STAFF}', '${OTHER}', '${GADMIN}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.branches WHERE id IN ('${BRANCH}', '${OTHER_BRANCH}')`);
  await prisma.$disconnect();
  server.close();
}
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
