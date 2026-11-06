/**
 * Temporary HTTP smoke test for payroll, finance, benefits and work-log routes.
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
const { payrollRoutes, financeRoutes, benefitsRoutes, workLogRoutes } = await import('../routes/payroll/payroll-finance.routes.js');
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
app.use('/payroll', payrollRoutes);
app.use('/finance', financeRoutes);
app.use('/benefits', benefitsRoutes);
app.use('/work-logs', workLogRoutes);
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
  const OTHER_PAY = await prisma.payroll_records.create({ data: { employee_id: OTHER, month: '2026-10', base_salary: 950, net_pay: 900, status: 'paid', branch_id: OTHER_BRANCH } });
  const mine = await call('POST', '/payroll/records', tokens.hr, { employee_id: STAFF, month: '2026-10', base_salary: 900, net_pay: 850, status: 'draft', branch_id: BRANCH });
  check('branch payroll creates a payroll record', mine.status === 201 && mine.body.data?.net_pay === 850, mine.body);
  const staffCreate = await call('POST', '/payroll/records', tokens.staff, { employee_id: STAFF, month: '2026-11', base_salary: 99999, status: 'draft' });
  check('employee cannot create own payroll record', staffCreate.status === 403, staffCreate.body);
  const own = await call('GET', '/payroll/records', tokens.staff);
  check('employee sees only own payslips', own.status === 200 && own.body.data?.length === 1 && own.body.data[0].employee_id === STAFF, own.body);
  const hrList = await call('GET', '/payroll/records', tokens.hr);
  check('branch payroll does not see another branch', hrList.body.data?.every((r: any) => r.id !== OTHER_PAY.id), hrList.body);
  const staffEdit = await call('PATCH', `/payroll/records/${mine.body.data?.id}`, tokens.staff, { net_pay: 99999 });
  check('employee cannot edit own payslip', staffEdit.status === 403, staffEdit.body);

  const run = await call('POST', '/payroll/runs', tokens.hr, { period: '2026-10', branch_id: BRANCH, total_base: 900, total_net: 850, employee_count: 1, status: 'pending_approval' });
  check('payroll staff create a run pending approval', run.status === 201, run.body);
  const preApproved = await call('POST', '/payroll/runs', tokens.hr, { period: '2026-11', branch_id: BRANCH, total_net: 1, employee_count: 1, status: 'approved' });
  check('payroll staff cannot create an approved run', preApproved.status === 403, preApproved.body);
  const selfApprove = await call('PATCH', `/payroll/runs/${run.body.data?.id}`, tokens.hr, { status: 'approved' });
  check('payroll staff without approval module cannot approve a run', selfApprove.status === 403, selfApprove.body);
  const appr = await call('POST', '/payroll/approvals', tokens.hr, { run_id: run.body.data?.id, approver_name: 'CFO', status: 'pending' });
  check('payroll staff add an approval step', appr.status === 201, appr.body);
  const decide = await call('PATCH', `/payroll/approvals/${appr.body.data?.id}`, tokens.hr, { status: 'approved', acted_at: new Date().toISOString() });
  check('approval decision needs payroll-approval', decide.status === 403, decide.body);
  const crossRun = await call('POST', '/payroll/runs', tokens.hr, { period: '2026-10', branch_id: OTHER_BRANCH, total_net: 1, employee_count: 1, status: 'draft' });
  check('cannot create a run for another branch', crossRun.status === 403, crossRun.body);
  const staffRuns = await call('GET', '/payroll/runs', tokens.staff);
  check('employees without payroll see no runs', staffRuns.status === 200 && staffRuns.body.data?.length === 0, staffRuns.body);

  const plan = await call('POST', '/benefits/plans', tokens.hr, { name: 'Health', status: 'active', branch_id: BRANCH });
  check('benefits staff create a plan', plan.status === 201, plan.body);
  const plans = await call('GET', '/benefits/plans', tokens.staff);
  check('everyone can read benefit plans', plans.status === 200 && plans.body.data?.length >= 1, plans.body);
  const enrol = await call('POST', '/benefits/enrollments', tokens.staff, { plan_id: plan.body.data?.id, employee_id: STAFF, status: 'enrolled' });
  check('employee enrols themselves', enrol.status === 201, enrol.body);
  const enrolOther = await call('POST', '/benefits/enrollments', tokens.staff, { plan_id: plan.body.data?.id, employee_id: HR, status: 'enrolled' });
  check('employee cannot enrol a colleague', enrolOther.status === 403, enrolOther.body);
  const optOut = await call('PATCH', `/benefits/enrollments/${enrol.body.data?.id}`, tokens.staff, { status: 'opted_out' });
  check('employee opts out of own benefit', optOut.status === 200, optOut.body);
  const staffPlan = await call('PATCH', `/benefits/plans/${plan.body.data?.id}`, tokens.staff, { name: 'Free money' });
  check('employee cannot edit a plan', staffPlan.status === 403, staffPlan.body);

  const exp = await call('POST', '/finance/expenses', tokens.hr, { category: 'Travel', amount: 120, date: '2026-10-30', status: 'pending', branch_id: BRANCH });
  check('finance staff record an expense', exp.status === 201, exp.body);
  const staffExp = await call('GET', '/finance/expenses', tokens.staff);
  check('employees without finance see no expenses', staffExp.status === 200 && staffExp.body.data?.length === 0, staffExp.body);
  const policy = await call('POST', '/finance/branch-policies', tokens.hr, { branch_id: OTHER_BRANCH, monthly_budget_limit: 1, auto_approve_threshold: 1, receipt_required_above: 1, require_two_approvers_above: 1 });
  check('cannot set another branch finance policy', policy.status === 403, policy.body);

  const payInc = await call('GET', '/payroll/records?include=employees', tokens.hr);
  const payEmp = payInc.body.data?.[0]?.employees || {};
  check('payroll list embeds basic employee fields only', payInc.status === 200 && payEmp.first_name && !('basic_salary' in payEmp) && !('national_id_number' in payEmp), payEmp);
  const enrInc = await call('GET', '/benefits/enrollments?include=employees,benefit_plans', tokens.staff);
  check('enrollments embed plan and employee', enrInc.status === 200 && enrInc.body.data?.[0]?.benefit_plans?.name === 'Health' && enrInc.body.data?.[0]?.employees?.first_name === 'Sam', enrInc.body);
  const expInc = await call('GET', '/finance/expenses?include=branches', tokens.hr);
  check('expenses embed branch name', expInc.status === 200 && expInc.body.data?.[0]?.branches?.name === 'Main', expInc.body);
  const badInc = await call('GET', '/payroll/records?include=branches', tokens.hr);
  check('non-whitelisted include rejected', badInc.status === 400, badInc.body);
  const log = await call('POST', '/work-logs', tokens.staff, { employee_id: STAFF, log_date: '2026-10-30', activity: 'Close books' });
  check('employee writes own work log', log.status === 201 && log.body.data?.log_date === '2026-10-30', log.body);
  const logOther = await call('POST', '/work-logs', tokens.staff, { employee_id: HR, log_date: '2026-10-30', activity: 'X' });
  check('employee cannot write a colleague work log', logOther.status === 403, logOther.body);
} finally {
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee_field_setting', entity_id: FIELD } });
  await prisma.employee_field_settings.deleteMany({ where: { id: FIELD } });
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee', entity_id: { in: [HR, STAFF, OTHER] } } });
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
