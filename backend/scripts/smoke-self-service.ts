/**
 * Temporary HTTP smoke test for self-service own-record endpoints.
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
const { scheduleTemplateRoutes } = await import('../modules/attendance/routes/schedule-templates.routes.js');
const { leaveSettingsRoutes } = await import('../modules/leave/routes/leave-settings.routes.js');
const { authenticate } = await import('../shared/middleware/auth.middleware.js');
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
await prisma.$executeRawUnsafe(`UPDATE public.app_roles SET allowed_modules = '{payroll,finance,benefits}' WHERE id = 901`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${HR}', 'hr@test.local', 901), ('${STAFF}', 'staff@test.local', 902), ('${OTHER}', 'other@test.local', 903)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${SID.hr}', '${HR}', 'h', now() + interval '1 hour'), ('${SID.staff}', '${STAFF}', 's', now() + interval '1 hour'), ('${SID.global}', '${OTHER}', 'g', now() + interval '1 hour')`);
await prisma.employee_field_settings.create({ data: { id: FIELD, field_key: 'smoke_field', field_label: 'Smoke field' } });

const app = express();
app.use(express.json());
app.use('/attendance', authenticate, scheduleTemplateRoutes);
app.use('/reference', authenticate, leaveSettingsRoutes);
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
  await prisma.attendance_records.createMany({ data: [
    { employee_id: STAFF, date: new Date('2026-10-01T00:00:00.000Z'), clock_in: new Date('1970-01-01T08:05:00.000Z'), status: 'late' },
    { employee_id: STAFF, date: new Date('2026-10-20T00:00:00.000Z'), status: 'ontime' },
    { employee_id: HR, date: new Date('2026-10-20T00:00:00.000Z'), status: 'ontime' },
  ] });
  const mine = await call('GET', '/attendance/my-records', tokens.staff);
  check('own attendance only', mine.status === 200 && mine.body.data?.length === 2 && mine.body.data.every((r: any) => r.employee_id === STAFF), mine.body);
  check('dates and times in Supabase format', mine.body.data?.[1]?.date === '2026-10-01' && mine.body.data?.[1]?.clock_in === '08:05:00', mine.body.data);
  const ranged = await call('GET', '/attendance/my-records?from=2026-10-10&to=2026-10-31', tokens.staff);
  check('date range filters own records', ranged.body.data?.length === 1, ranged.body);
  const badRange = await call('GET', '/attendance/my-records?from=yesterday', tokens.staff);
  check('invalid range rejected', badRange.status === 400, badRange.body);
  const shifts = await call('GET', '/attendance/my-shifts', tokens.staff);
  check('own shift list returns', shifts.status === 200 && Array.isArray(shifts.body.data), shifts.body);
  const policies = await call('GET', '/reference/leave-type-policies', tokens.staff);
  check('leave type policies readable', policies.status === 200 && Array.isArray(policies.body.data), policies.body);
} finally {
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee_field_setting', entity_id: FIELD } });
  await prisma.employee_field_settings.deleteMany({ where: { id: FIELD } });
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee', entity_id: { in: [HR, STAFF, OTHER] } } });
  await prisma.$executeRawUnsafe(`DELETE FROM public.attendance_records WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.work_logs WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.benefit_enrollments WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.benefit_plans WHERE branch_id IN ('${BRANCH}', '${OTHER_BRANCH}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.expense_records WHERE branch_id IN ('${BRANCH}', '${OTHER_BRANCH}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.branch_finance_policies WHERE branch_id IN ('${BRANCH}', '${OTHER_BRANCH}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.payroll_approvals WHERE run_id IN (SELECT id FROM public.payroll_runs WHERE branch_id IN ('${BRANCH}', '${OTHER_BRANCH}'))`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.payroll_runs WHERE branch_id IN ('${BRANCH}', '${OTHER_BRANCH}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.payroll_records WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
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
