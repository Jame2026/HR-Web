/**
 * Temporary HTTP smoke test for /onboarding and /offboarding record routes.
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
const { onboardingRoutes, offboardingRoutes } = await import('../modules/employee-lifecycle/routes/onboarding.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../modules/auth/services/token.service.js');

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
await prisma.$executeRawUnsafe(`UPDATE public.app_roles SET allowed_modules = '{onboarding,onboarding-checklist,offboard}' WHERE id = 901`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${HR}', 'hr@test.local', 901), ('${STAFF}', 'staff@test.local', 902), ('${OTHER}', 'other@test.local', 903)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${SID.hr}', '${HR}', 'h', now() + interval '1 hour'), ('${SID.staff}', '${STAFF}', 's', now() + interval '1 hour'), ('${SID.global}', '${OTHER}', 'g', now() + interval '1 hour')`);
await prisma.employee_field_settings.create({ data: { id: FIELD, field_key: 'smoke_field', field_label: 'Smoke field' } });

const app = express();
app.use(express.json());
app.use('/onboarding', onboardingRoutes);
app.use('/offboarding', offboardingRoutes);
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
};
async function call(method: string, path: string, token: string, body?: object) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() as { data?: any } };
}
const byId = (rows: any[], id: string) => rows.find((row) => row.id === id) || {};

try {
  const staffReq = await call('POST', '/onboarding/requests', tokens.staff, { employee_id: STAFF, stage: 'pre-boarding', day_count: 0, status: 'in_progress' });
  check('staff cannot open an onboarding request', staffReq.status === 403, staffReq.body);
  const req1 = await call('POST', '/onboarding/requests', tokens.hr, { employee_id: STAFF, stage: 'pre-boarding', day_count: 0, status: 'in_progress' });
  const reqId = req1.body.data?.id;
  check('branch HR opens onboarding for own-branch employee', req1.status === 201 && Boolean(reqId), req1.body);
  const cross = await call('POST', '/onboarding/requests', tokens.hr, { employee_id: OTHER, stage: 'pre-boarding', day_count: 0, status: 'in_progress' });
  check('branch HR cannot open onboarding in another branch', cross.status === 403, cross.body);
  const otherReq = await prisma.onboarding_requests.create({ data: { employee_id: OTHER, stage: 'pre-boarding', day_count: 0, status: 'in_progress' } });

  const missing = await call('POST', '/onboarding/checklist-tasks', tokens.hr, { task_name: 'Laptop' });
  check('required parent is enforced', missing.status === 400, missing.body);
  const task = await call('POST', '/onboarding/checklist-tasks', tokens.hr, { onboarding_request_id: reqId, task_name: 'Laptop', sort_order: 1 });
  const taskId = task.body.data?.id;
  check('branch HR adds a checklist task', task.status === 201 && Boolean(taskId), task.body);
  const crossTask = await call('POST', '/onboarding/checklist-tasks', tokens.hr, { onboarding_request_id: otherReq.id, task_name: 'X' });
  check('cannot add tasks to another branch onboarding', crossTask.status === 403, crossTask.body);

  const done = await call('PATCH', `/onboarding/checklist-tasks/${taskId}`, tokens.staff, { completed: true, completed_at: new Date().toISOString(), completed_by: 'Sam' });
  check('employee completes own checklist task', done.status === 200 && done.body.data?.completed === true, done.body);
  const rename = await call('PATCH', `/onboarding/checklist-tasks/${taskId}`, tokens.staff, { task_name: 'Skip' });
  check('employee cannot rename own checklist task', rename.status === 403, rename.body);

  const ownTasks = await call('GET', `/onboarding/checklist-tasks?onboarding_request_id=${reqId}`, tokens.staff);
  check('employee sees own checklist', ownTasks.status === 200 && ownTasks.body.data?.length === 1, ownTasks.body);
  const staffAll = await call('GET', '/onboarding/requests', tokens.staff);
  check('employee lists only own onboarding', staffAll.status === 200 && staffAll.body.data?.length === 1 && staffAll.body.data[0].employee_id === STAFF, staffAll.body);
  const hrAll = await call('GET', '/onboarding/requests', tokens.hr);
  check('branch HR lists only own-branch onboarding', hrAll.body.data?.every((r: any) => r.employee_id !== OTHER) && hrAll.body.data?.length >= 1, hrAll.body);
  const withEmp = await call('GET', '/onboarding/requests?include=employee', tokens.hr);
  const emp = withEmp.body.data?.[0]?.employees || {};
  check('include=employee returns names and branch for managers', withEmp.status === 200 && emp.first_name === 'Sam' && emp.branches?.name === 'Main' && 'resume_url' in emp, emp);
  check('included employee never carries salary, ID or bank data', !('basic_salary' in emp) && !('national_id_number' in emp) && !('bank_accounts' in emp), emp);
  const staffEmp = (await call('GET', '/onboarding/requests?include=employee', tokens.staff)).body.data?.[0]?.employees || {};
  check('employee sees basic fields of their own record only', staffEmp.first_name === 'Sam' && !('resume_url' in staffEmp), staffEmp);
  const badInclude = await call('GET', '/onboarding/checklist-tasks?include=employee', tokens.hr);
  check('include is refused where not configured', badInclude.status === 400, badInclude.body);
  const peek = await call('GET', `/onboarding/requests/${otherReq.id}`, tokens.staff);
  check('employee cannot read another employee onboarding', peek.status === 403, peek.body);
  const badFilter = await call('GET', '/onboarding/requests?deleted_at=x', tokens.hr);
  check('unsupported filters rejected', badFilter.status === 400, badFilter.body);
  const badUuid = await call('GET', '/onboarding/checklist-tasks?onboarding_request_id=undefined', tokens.hr);
  check('malformed filter value rejected with 400', badUuid.status === 400, badUuid.body);

  const doc = await call('POST', '/onboarding/documents', tokens.staff, { onboarding_request_id: reqId, employee_id: STAFF, document_name: 'ID card', status: 'uploaded', file_url: 'https://files.test/id.pdf' });
  check('employee uploads own onboarding document', doc.status === 201, doc.body);
  const docOther = await call('POST', '/onboarding/documents', tokens.staff, { onboarding_request_id: otherReq.id, employee_id: OTHER, document_name: 'ID card', status: 'uploaded' });
  check('employee cannot upload for someone else', docOther.status === 403, docOther.body);

  const off = await call('POST', '/offboarding/requests', tokens.hr, { employee_id: STAFF, last_day: '2026-12-31', status: 'pending' });
  check('branch HR opens offboarding; last_day as YYYY-MM-DD', off.status === 201 && off.body.data?.last_day === '2026-12-31', off.body);
  const offTask = await call('POST', '/offboarding/tasks', tokens.hr, { offboarding_id: off.body.data?.id, title: 'Return laptop', status: 'pending' });
  check('branch HR adds an offboarding task', offTask.status === 201, offTask.body);
  const staffOff = await call('PATCH', `/offboarding/tasks/${offTask.body.data?.id}`, tokens.staff, { status: 'done' });
  check('employee cannot change offboarding tasks', staffOff.status === 403, staffOff.body);

  const activity = await call('GET', `/onboarding/requests/${reqId}/activity`, tokens.hr);
  check('branch HR reads onboarding activity', activity.status === 200 && activity.body.data?.length >= 1, activity.body);
  const ownActivity = await call('GET', `/onboarding/requests/${reqId}/activity`, tokens.staff);
  check('employee reads own onboarding activity', ownActivity.status === 200, ownActivity.body);
  const otherActivity = await call('GET', `/onboarding/requests/${otherReq.id}/activity`, tokens.hr);
  check('cannot read another branch onboarding activity', otherActivity.status === 403, otherActivity.body);
  const offDel = await call('DELETE', `/offboarding/requests/${off.body.data?.id}`, tokens.hr);
  check('offboarding requests cannot be hard-deleted', offDel.status === 405, offDel.body);
  const del = await call('DELETE', `/onboarding/checklist-tasks/${taskId}`, tokens.hr);
  const gone = await call('GET', `/onboarding/checklist-tasks/${taskId}`, tokens.hr);
  check('soft-deleted task is gone', del.status === 200 && gone.status === 404, gone.body);
  const staffDel = await call('DELETE', `/onboarding/requests/${reqId}`, tokens.staff);
  check('employee cannot delete onboarding', staffDel.status === 403, staffDel.body);
} finally {
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee_field_setting', entity_id: FIELD } });
  await prisma.employee_field_settings.deleteMany({ where: { id: FIELD } });
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee', entity_id: { in: [HR, STAFF, OTHER] } } });
  await prisma.$executeRawUnsafe(`DELETE FROM public.offboarding_tasks WHERE offboarding_id IN (SELECT id FROM public.offboarding_requests WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}'))`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.offboarding_requests WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.onboarding_checklist_tasks WHERE onboarding_request_id IN (SELECT id FROM public.onboarding_requests WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}'))`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.onboarding_documents WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.onboarding_requests WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.audit_logs WHERE module IN ('onboarding', 'onboarding-checklist', 'offboard') OR entity_type LIKE 'onboarding%' OR entity_type LIKE 'offboarding%'`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.user_sessions WHERE id IN ('${SID.hr}', '${SID.staff}', '${SID.global}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.user_role_assignments WHERE role_id IN (901, 902, 903)`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.app_roles WHERE id IN (901, 902, 903)`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.employees WHERE id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.branches WHERE id IN ('${BRANCH}', '${OTHER_BRANCH}')`);
  await prisma.$disconnect();
  server.close();
}
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
