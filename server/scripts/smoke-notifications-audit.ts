/**
 * Temporary HTTP smoke test for /notifications bulk actions and the read-only /audit-logs.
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
const { notificationsRoutes } = await import('../routes/system/notifications.routes.js');
const { auditRoutes } = await import('../routes/system/audit.routes.js');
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
await prisma.$executeRawUnsafe(`UPDATE public.app_roles SET allowed_modules = '{notifications,audit-log}' WHERE id = 922`);
const app = express();
app.use(express.json());
app.use('/notifications', notificationsRoutes);
app.use('/audit-logs', auditRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}`;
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
  const mine = await prisma.notifications.create({ data: { title: 'For Sam', recipient_user_id: STAFF } });
  const hrOwn = await prisma.notifications.create({ data: { title: 'For Hana', recipient_user_id: HR } });
  const branchCast = await prisma.notifications.create({ data: { title: 'Branch news', branch_id: BRANCH } });
  const companyCast = await prisma.notifications.create({ data: { title: 'Company news' } });
  await prisma.audit_logs.createMany({ data: [
    { module: 'leave', action: 'created', branch_id: BRANCH, description: 'b1' },
    { module: 'leave', action: 'created', branch_id: OTHER_BRANCH, description: 'b2' },
  ] });

  const list = await call('GET', '/notifications', tokens.staff);
  const ids = (list.body.data || []).map((n: any) => n.id);
  check('staff sees own, branch and company notifications only', ids.includes(mine.id) && ids.includes(branchCast.id) && ids.includes(companyCast.id) && !ids.includes(hrOwn.id), ids);
  const readOther = await call('POST', '/notifications/read', tokens.staff, { ids: [hrOwn.id] });
  const hrAfter = await prisma.notifications.findUnique({ where: { id: hrOwn.id } });
  check('mark-read ignores notifications addressed to someone else', readOther.status === 200 && hrAfter?.is_read === false, readOther.body);
  const readAll = await call('POST', '/notifications/read', tokens.staff, { all: true });
  check('mark all read covers only visible notifications', readAll.status === 200 && readAll.body.data?.count === 3, readAll.body);
  const delOther = await call('POST', '/notifications/delete', tokens.staff, { ids: [hrOwn.id] });
  check('cannot delete someone else\u2019s notification', delOther.status === 403, delOther.body);
  const delCast = await call('POST', '/notifications/delete', tokens.staff, { ids: [branchCast.id] });
  check('staff cannot delete branch broadcasts', delCast.status === 403, delCast.body);
  const delOwn = await call('POST', '/notifications/delete', tokens.staff, { ids: [mine.id] });
  check('staff deletes own notification', delOwn.status === 200 && delOwn.body.data?.count === 1, delOwn.body);
  const hrCast = await call('POST', '/notifications/delete', tokens.hr, { ids: [branchCast.id] });
  check('notifications module holder deletes own-branch broadcast', hrCast.status === 200, hrCast.body);
  const hrCompany = await call('POST', '/notifications/delete', tokens.hr, { ids: [companyCast.id] });
  check('branch-bound holder cannot delete company-wide broadcast', hrCompany.status === 403, hrCompany.body);
  const badBody = await call('POST', '/notifications/read', tokens.staff, {});
  check('mark-read needs ids or all', badBody.status === 400, badBody.body);

  const staffAudit = await call('GET', '/audit-logs', tokens.staff);
  check('staff without audit-log access sees no audit entries', staffAudit.status === 200 && staffAudit.body.data?.length === 0, staffAudit.body);
  const hrAudit = await call('GET', '/audit-logs', tokens.hr);
  check('branch audit viewer sees only own-branch entries', hrAudit.status === 200 && hrAudit.body.data?.length >= 1 && hrAudit.body.data.every((r: any) => r.branch_id === BRANCH), hrAudit.body);
  const gAudit = await call('GET', '/audit-logs', tokens.superAdmin);
  check('global admin sees all branches', gAudit.body.data?.some((r: any) => r.branch_id === OTHER_BRANCH), gAudit.body);
  const del = await fetch(`${baseUrl}/audit-logs/${hrAudit.body.data?.[0]?.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${tokens.superAdmin}` } });
  check('audit log has no delete endpoint', del.status === 404, del.status);
} finally {
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee_field_setting', entity_id: FIELD } });
  await prisma.employee_field_settings.deleteMany({ where: { id: FIELD } });
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee', entity_id: { in: [HR, STAFF, OTHER] } } });
  await prisma.$executeRawUnsafe(`DELETE FROM public.notifications WHERE title IN ('For Sam', 'For Hana', 'Branch news', 'Company news')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.audit_logs WHERE branch_id IN ('${BRANCH}', '${OTHER_BRANCH}')`);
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
