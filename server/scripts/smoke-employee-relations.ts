/**
 * Temporary HTTP smoke test for /hr routes (movements, exits, training, disciplinary, performance, complaints).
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
const { employeeRelationsRoutes } = await import('../routes/employees/employee-relations.routes.js');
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
await prisma.$executeRawUnsafe(`UPDATE public.app_roles SET allowed_modules = '{employees,exit,training,disciplinary,performance,complaints}' WHERE id = 901`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${HR}', 'hr@test.local', 901), ('${STAFF}', 'staff@test.local', 902), ('${OTHER}', 'other@test.local', 903)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${SID.hr}', '${HR}', 'h', now() + interval '1 hour'), ('${SID.staff}', '${STAFF}', 's', now() + interval '1 hour'), ('${SID.global}', '${OTHER}', 'g', now() + interval '1 hour')`);
await prisma.employee_field_settings.create({ data: { id: FIELD, field_key: 'smoke_field', field_label: 'Smoke field' } });

const app = express();
app.use(express.json());
app.use('/hr', employeeRelationsRoutes);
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
  // Complaints: anonymity and scoping.
  const anon = await call('POST', '/hr/complaints', tokens.staff, { type: 'complaint', entry_date: '2026-10-30', target_to: 'HR', subject: 'Noise', details: 'Too loud', status: 'open', branch_id: BRANCH, show_identity: false });
  check('employee submits an anonymous complaint', anon.status === 201, anon.body);
  check('anonymous complaint response carries no submitter', !('employee_id' in (anon.body.data || {})) && !('recorded_by' in (anon.body.data || {})), anon.body.data);
  const named = await call('POST', '/hr/complaints', tokens.staff, { type: 'suggestion', entry_date: '2026-10-30', target_to: 'HR', subject: 'Snacks', details: 'More fruit', status: 'open', branch_id: BRANCH, show_identity: true });
  check('employee submits a named suggestion', named.status === 201 && named.body.data?.employee_id === STAFF, named.body);
  const forOther = await call('POST', '/hr/complaints', tokens.staff, { employee_id: HR, type: 'complaint', entry_date: '2026-10-30', target_to: 'HR', subject: 'X', details: 'Y', status: 'open', branch_id: BRANCH });
  check('employee cannot file in someone else\u2019s name', forOther.status === 403, forOther.body);
  const otherBranch = await prisma.complaints_suggestions.create({ data: { type: 'complaint', entry_date: new Date('2026-10-30T00:00:00.000Z'), target_to: 'HR', subject: 'Far', details: 'Away', status: 'open', branch_id: OTHER_BRANCH, employee_id: OTHER, show_identity: true } });
  const hrList = await call('GET', '/hr/complaints', tokens.hr);
  const hrRows = hrList.body.data || [];
  const anonRow = hrRows.find((r: any) => r.id === anon.body.data?.id) || {};
  check('HR sees own-branch entries only', hrList.status === 200 && hrRows.length === 2 && hrRows.every((r: any) => r.id !== otherBranch.id), hrRows.length);
  check('HR never sees who filed an anonymous complaint', anonRow.subject === 'Noise' && !('employee_id' in anonRow) && !('employees' in anonRow), anonRow);
  const namedRow = hrRows.find((r: any) => r.id === named.body.data?.id) || {};
  check('named entry shows basic submitter fields only', namedRow.employees?.first_name === 'Sam' && !('basic_salary' in (namedRow.employees || {})), namedRow.employees);
  const staffList = await call('GET', '/hr/complaints', tokens.staff);
  check('employee without module sees only their named entries', staffList.status === 200 && staffList.body.data?.every((r: any) => r.employee_id === STAFF || !('employee_id' in r)) && staffList.body.data?.length >= 1, staffList.body);
  const staffEdit = await call('PATCH', `/hr/complaints/${named.body.data?.id}`, tokens.staff, { status: 'closed' });
  check('employee cannot change complaint status', staffEdit.status === 403, staffEdit.body);
  const hrEdit = await call('PATCH', `/hr/complaints/${named.body.data?.id}`, tokens.hr, { status: 'closed' });
  check('HR updates an own-branch entry', hrEdit.status === 200 && hrEdit.body.data?.status === 'closed', hrEdit.body);
  const crossEdit = await call('PATCH', `/hr/complaints/${otherBranch.id}`, tokens.hr, { status: 'closed' });
  check('HR cannot update another branch entry', crossEdit.status === 403, crossEdit.body);

  // Disciplinary and performance: employee reads own only.
  const warn = await call('POST', '/hr/disciplinary/records', tokens.hr, { employee_id: STAFF, title: 'Late twice', status: 'open' });
  check('HR records a disciplinary entry', warn.status === 201, warn.body);
  const staffWarn = await call('POST', '/hr/disciplinary/records', tokens.staff, { employee_id: STAFF, title: 'Self', status: 'open' });
  check('employee cannot create disciplinary records', staffWarn.status === 403, staffWarn.body);
  const ownWarn = await call('GET', '/hr/disciplinary/records', tokens.staff);
  check('employee reads own disciplinary records', ownWarn.status === 200 && ownWarn.body.data?.length === 1, ownWarn.body);
  const goal = await call('POST', '/hr/performance/goals', tokens.hr, { employee_id: STAFF, title: 'Ship v2', progress: 0, status: 'active' });
  const progress = await call('PATCH', `/hr/performance/goals/${goal.body.data?.id}`, tokens.staff, { progress: 50 });
  check('employee updates own goal progress', progress.status === 200 && progress.body.data?.progress === 50, progress.body);
  const retitle = await call('PATCH', `/hr/performance/goals/${goal.body.data?.id}`, tokens.staff, { title: 'Easy goal' });
  check('employee cannot rewrite own goal', retitle.status === 403, retitle.body);

  const review = await call('POST', '/hr/performance/reviews', tokens.hr, { employee_id: STAFF, reviewer_id: HR, year: 2026, quarter: 'Q4', status: 'draft' });
  check('HR creates a review', review.status === 201, review.body);
  const reviews = await call('GET', '/hr/performance/reviews?include=employee,reviewer', tokens.staff);
  const r0 = reviews.body.data?.[0] || {};
  check('reviews embed employee and reviewer by alias (basic fields)', reviews.status === 200 && r0.employee?.first_name === 'Sam' && r0.reviewer?.first_name === 'Hana' && !('basic_salary' in (r0.reviewer || {})), r0);
  // Training: courses public, self-enrolment.
  const course = await call('POST', '/hr/training/courses', tokens.hr, { title: 'Safety', status: 'active', branch_id: BRANCH });
  check('HR creates a course', course.status === 201, course.body);
  const courses = await call('GET', '/hr/training/courses?include=branches', tokens.staff);
  check('employees browse courses with branch names', courses.status === 200 && courses.body.data?.[0]?.branches?.name === 'Main', courses.body);
  const enrol = await call('POST', '/hr/training/enrollments', tokens.staff, { course_id: course.body.data?.id, employee_id: STAFF, status: 'enrolled', progress: 0 });
  check('employee enrols themselves', enrol.status === 201, enrol.body);
  const enrolInc = await call('GET', '/hr/training/enrollments?include=training_courses,employees', tokens.staff);
  check('enrolment embeds course and basic employee', enrolInc.body.data?.[0]?.training_courses?.title === 'Safety' && enrolInc.body.data?.[0]?.employees?.first_name === 'Sam', enrolInc.body);
  const cert = await call('PATCH', `/hr/training/enrollments/${enrol.body.data?.id}`, tokens.staff, { certificate_issued: true });
  check('employee cannot issue own certificate', cert.status === 403, cert.body);

  // Movements, exits, legacy.
  const move = await call('POST', '/hr/movements', tokens.hr, { employee_id: STAFF, movement_type: 'promotion', title: 'To lead', effective_date: '2026-11-01', previous_values: {}, new_values: { position: 'Lead' }, branch_id: BRANCH });
  check('HR records a movement; date as YYYY-MM-DD', move.status === 201 && move.body.data?.effective_date === '2026-11-01', move.body);
  const legacy = await call('GET', '/hr/movements/legacy', tokens.hr);
  check('legacy movement route is not shadowed by /:id', legacy.status === 200 && Array.isArray(legacy.body.data), legacy.body);
  const staffLegacy = await call('GET', '/hr/movements/legacy', tokens.staff);
  check('legacy movements hidden from non-module users', staffLegacy.body.data?.length === 0, staffLegacy.body);
  const exit = await call('POST', '/hr/exits', tokens.hr, { employee_id: STAFF, exit_type: 'resignation', last_working_day: '2026-12-31', reason_type: 'personal', status: 'pending' });
  check('HR records an exit', exit.status === 201 && exit.body.data?.last_working_day === '2026-12-31', exit.body);
  const crossExit = await call('POST', '/hr/exits', tokens.hr, { employee_id: OTHER, exit_type: 'resignation', last_working_day: '2026-12-31', reason_type: 'personal', status: 'pending' });
  check('HR cannot record an exit in another branch', crossExit.status === 403, crossExit.body);
  const types = await call('GET', '/hr/exit-types', tokens.staff);
  check('exit types readable by everyone', types.status === 200, types.body);
  const typeEdit = await call('POST', '/hr/exit-types', tokens.hr, { name: 'Layoff', status: 'active' });
  check('branch-bound HR cannot change company-wide exit types', typeEdit.status === 403, typeEdit.body);
} finally {
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee_field_setting', entity_id: FIELD } });
  await prisma.employee_field_settings.deleteMany({ where: { id: FIELD } });
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee', entity_id: { in: [HR, STAFF, OTHER] } } });
  await prisma.$executeRawUnsafe(`DELETE FROM public.complaints_suggestions WHERE branch_id IN ('${BRANCH}', '${OTHER_BRANCH}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.disciplinary_records WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.performance_reviews WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.performance_goals WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.training_enrollments WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.training_courses WHERE branch_id IN ('${BRANCH}', '${OTHER_BRANCH}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.employee_movements WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.employee_exits WHERE employee_id IN ('${HR}', '${STAFF}', '${OTHER}')`);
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
