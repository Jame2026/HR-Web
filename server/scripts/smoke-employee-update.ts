/**
 * Temporary HTTP smoke test for PATCH /employees/:id and the duplicate check.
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
const { employeeRoutes } = await import('../routes/employees/employee.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');

const HR = '11111111-1111-4111-8111-111111111111';
const STAFF = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const BRANCH = '66666666-6666-4666-8666-666666666666';
const OTHER_BRANCH = '77777777-7777-4777-8777-777777777777';
const PAY = '44444444-4444-4444-8444-444444444444';
const SID = { hr: '55555555-5555-4555-8555-555555555551', staff: '55555555-5555-4555-8555-555555555552', pay: '55555555-5555-4555-8555-555555555553' };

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
  ('${OTHER}', 'Oli', 'Other', 'other@test.local', '${OTHER_BRANCH}', 'E3', 950, 'N-OT', '[{"number":"333"}]', '013'),
  ('${PAY}', 'Pia', 'Pay', 'pay@test.local', '${BRANCH}', 'E4', 1500, 'N-PA', '[]', '014')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, name, branch_id, allowed_modules) VALUES (901, 'Branch HR', '${BRANCH}', '{employees}'), (902, 'Staff', null, '{dashboard}'), (903, 'Branch Payroll HR', '${BRANCH}', '{employees,payroll}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${HR}', 'hr@test.local', 901), ('${STAFF}', 'staff@test.local', 902), ('${PAY}', 'pay@test.local', 903)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${SID.hr}', '${HR}', 'h', now() + interval '1 hour'), ('${SID.staff}', '${STAFF}', 's', now() + interval '1 hour'), ('${SID.pay}', '${PAY}', 'p', now() + interval '1 hour')`);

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
  pay: await tokenService.signAccessToken({ id: PAY, email: 'pay@test.local' }, SID.pay),
};
async function call(method: string, path: string, token: string, body?: object) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() as { data?: any } };
}
const byId = (rows: any[], id: string) => rows.find((row) => row.id === id) || {};

try {
  const own = await call('PATCH', `/${STAFF}`, tokens.staff, { phone: '099 111 222', current_address: 'Street 1' });
  check('staff edits own contact details', own.status === 200 && own.body.data?.current_address === 'Street 1', own.body);
  const ownRole = await call('PATCH', `/${STAFF}`, tokens.staff, { position: 'Director' });
  check('staff cannot change own position', ownRole.status === 403, ownRole.body);
  const ownSalary = await call('PATCH', `/${STAFF}`, tokens.staff, { basic_salary: 99999 });
  check('staff cannot change own salary', ownSalary.status === 403, ownSalary.body);
  const colleague = await call('PATCH', `/${HR}`, tokens.staff, { phone: '012 000 000' });
  check('staff cannot edit a colleague', colleague.status === 403, colleague.body);

  const hrEdit = await call('PATCH', `/${STAFF}`, tokens.hr, { position: 'Lead', join_date: '2025-09-15', annual_leave_days: 18 });
  check('branch HR edits own-branch employee; dates as YYYY-MM-DD', hrEdit.status === 200 && hrEdit.body.data?.join_date === '2025-09-15' && hrEdit.body.data?.position === 'Lead', hrEdit.body);
  const hrSalary = await call('PATCH', `/${STAFF}`, tokens.hr, { basic_salary: 1000 });
  check('employees module without payroll cannot change salary', hrSalary.status === 403, hrSalary.body);
  const paySalary = await call('PATCH', `/${STAFF}`, tokens.pay, { basic_salary: '1000.50' });
  check('payroll HR changes salary', paySalary.status === 200 && Number(paySalary.body.data?.basic_salary) === 1000.5, paySalary.body);
  const cross = await call('PATCH', `/${OTHER}`, tokens.hr, { position: 'X' });
  check('branch HR cannot edit another branch', cross.status === 403, cross.body);
  const move = await call('PATCH', `/${STAFF}`, tokens.hr, { branch_id: OTHER_BRANCH });
  check('branch HR cannot move an employee to another branch', move.status === 403, move.body);
  const selfManager = await call('PATCH', `/${STAFF}`, tokens.hr, { reports_to: STAFF });
  check('employee cannot report to themselves', selfManager.status === 400, selfManager.body);
  const manager = await call('PATCH', `/${STAFF}`, tokens.hr, { reports_to: HR });
  check('branch HR sets a manager', manager.status === 200 && manager.body.data?.reports_to === HR, manager.body);
  const chart = await call('GET', `/directory?branchId=${BRANCH}`, tokens.staff);
  const chartRows = chart.body.data || [];
  check('org chart directory filters to requested branch', chart.status === 200 && chartRows.length === 3 && chartRows.every((row: any) => row.branch_id === BRANCH), chartRows.length);
  check('org chart directory returns the updated reporting relationship', byId(chartRows, STAFF).reports_to === HR);
  check('org chart hides colleague phone and pay data from staff', !('phone' in byId(chartRows, HR)) && !('basic_salary' in byId(chartRows, HR)));
  const protectedField = await call('PATCH', `/${STAFF}`, tokens.hr, { deleted_at: null, id: OTHER });
  check('protected fields rejected', protectedField.status === 400, protectedField.body);
  const badType = await call('PATCH', `/${STAFF}`, tokens.hr, { annual_leave_days: 'lots' });
  check('badly typed field rejected', badType.status === 400, badType.body);
  const required = await call('PATCH', `/${STAFF}`, tokens.hr, { first_name: '' });
  check('required name cannot be cleared', required.status === 400, required.body);

  const dupEmail = await call('PATCH', `/${STAFF}`, tokens.hr, { email: 'HR@test.local' });
  check('duplicate email (case-insensitive) rejected with 409', dupEmail.status === 409, dupEmail.body);
  const dupPhone = await call('PATCH', `/${HR}`, tokens.hr, { phone: '+855 99 111 222' });
  check('duplicate phone (normalized) rejected with 409', dupPhone.status === 409, dupPhone.body);
  const check1 = await call('POST', '/duplicate-check', tokens.staff, { excludeId: HR, email: 'other@test.local', phone: '099111222' });
  check('duplicate check returns names only', check1.status === 200 && check1.body.data?.email?.id === OTHER && check1.body.data?.phone?.id === STAFF && !('phone' in (check1.body.data?.phone || {})), check1.body);
  const audits = await prisma.$queryRawUnsafe<Array<{ count: bigint }>>(`SELECT count(*) AS count FROM public.audit_logs WHERE entity_id IN ('${STAFF}', '${HR}')`);
  check('server wrote audit entries', Number(audits[0].count) >= 4, audits);
} finally {
  await prisma.audit_logs.deleteMany({ where: { entity_type: 'employee', entity_id: { in: [HR, STAFF, OTHER] } } });
  await prisma.$executeRawUnsafe(`DELETE FROM public.user_sessions WHERE id IN ('${SID.hr}', '${SID.staff}', '${SID.pay}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.user_role_assignments WHERE role_id IN (901, 902, 903)`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.app_roles WHERE id IN (901, 902, 903)`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.audit_logs WHERE entity_id IN ('${HR}', '${STAFF}', '${OTHER}', '${PAY}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.employees WHERE id IN ('${HR}', '${STAFF}', '${OTHER}', '${PAY}')`);
  await prisma.$executeRawUnsafe(`DELETE FROM public.branches WHERE id IN ('${BRANCH}', '${OTHER_BRANCH}')`);
  await prisma.$disconnect();
  server.close();
}
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
