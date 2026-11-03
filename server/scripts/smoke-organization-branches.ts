/**
 * Run against a fresh, empty scratch database with SMOKE_DATABASE_URL,
 * SMOKE_ALLOW_SCHEMA_CHANGES=1 and the normal auth environment configured.
 * Creates only the tables needed for branch summaries and employee directory reads.
 * The caller must drop the scratch database afterward.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';

if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') throw new Error('An isolated scratch database is required');
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DATABASE_URL;
const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { organizationRoutes } = await import('../routes/organization.routes.js');
const { employeeRoutes } = await import('../routes/employee.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');
const counts = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`;
if (Number(counts[0].count)) throw new Error('Scratch database must have no public tables');
const sql = execFileSync(process.execPath, [fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url)), 'migrate', 'diff', '--from-empty', '--to-schema-datamodel', fileURLToPath(new URL('../prisma/schema.prisma', import.meta.url)), '--script'], { encoding: 'utf8' });
for (const name of ['branches', 'employees', 'work_locations', 'biometric_devices', 'system_settings', 'app_roles', 'user_role_assignments', 'user_sessions']) {
  const statement = sql.match(new RegExp(`CREATE TABLE "${name}" \\([\\s\\S]*?\\n\\);`))?.[0];
  if (!statement) throw new Error(`Missing scratch table definition for ${name}`);
  await prisma.$executeRawUnsafe(statement);
}
const branchA = randomUUID();
const branchB = randomUUID();
const emptyBranch = randomUUID();
const deletedBranch = randomUUID();
const users = { global: randomUUID(), branch: randomUUID(), staff: randomUUID(), company: randomUUID() };
await prisma.branches.createMany({ data: [
  { id: branchA, name: 'Branch A', location: 'A', latitude: 11.5564, longitude: 104.9282, work_start_time: new Date('1970-01-01T07:30:00Z') },
  { id: branchB, name: 'Branch B', location: 'B' },
  { id: emptyBranch, name: 'Empty', location: '' },
  { id: deletedBranch, name: 'Deleted', location: '', deleted_at: new Date() },
] });
await prisma.employees.createMany({ data: [
  { id: users.global, first_name: 'Global', last_name: 'User', email: 'global@test.local', branch_id: branchA },
  { id: users.branch, first_name: 'Branch', last_name: 'User', email: 'branch@test.local', branch_id: branchA },
  { id: users.staff, first_name: 'Staff', last_name: 'User', email: 'staff@test.local', branch_id: branchA, basic_salary: 900, phone: 'employee-private-phone', national_id_number: 'employee-private-id' },
  { id: users.company, first_name: 'Company', last_name: 'User', email: 'company@test.local' },
  { first_name: 'Other', last_name: 'Branch', branch_id: branchB },
  { first_name: 'Deleted', last_name: 'Employee', branch_id: branchA, deleted_at: new Date() },
] });
await prisma.app_roles.createMany({ data: [
  { id: 1n, name: 'Global', is_admin: true },
  { id: 2n, name: 'Branch', branch_id: branchA, is_admin: false, allowed_modules: ['branches'] },
  { id: 3n, name: 'Company', allowed_modules: ['branches'] },
] });
for (const [key, roleId] of [['global', 1n], ['branch', 2n], ['company', 3n]] as const) {
  await prisma.user_role_assignments.create({ data: { user_id: users[key], email: `${key}@test.local`, role_id: roleId } });
}
const site = await prisma.work_locations.create({ data: { branch_id: branchA, name: 'Site A' } });
await prisma.employees.update({ where: { id: users.staff }, data: { default_work_location_id: site.id } });
await prisma.biometric_devices.createMany({ data: [
  { branch_id: branchA, device_name: 'A1', device_serial: 'SMOKE-A1' },
  { branch_id: branchA, device_name: 'A2', device_serial: 'SMOKE-A2' },
  { branch_id: branchB, device_name: 'B', device_serial: 'SMOKE-B' },
  { branch_id: deletedBranch, device_name: 'Deleted', device_serial: 'SMOKE-DELETED' },
] });
await prisma.system_settings.createMany({ data: [
  { key: `bu_profile_${branchA}`, value: JSON.stringify({ company_name: 'Legacy A' }) },
  { key: `bu_profile_${branchB}`, value: JSON.stringify({ company_name: 'Legacy B' }) },
  { key: `bu_profile_${deletedBranch}`, value: 'deleted-branch-profile' },
  { key: 'unrelated_secret', value: 'never-return-this-setting' },
] });
const tokens: Record<string, string> = {};
for (const [key, id] of Object.entries(users)) {
  const sid = randomUUID();
  await prisma.user_sessions.create({ data: { id: sid, user_id: id, refresh_token_hash: randomUUID(), expires_at: new Date(Date.now() + 3600000) } });
  tokens[key] = await tokenService.signAccessToken({ id, email: `${key}@test.local` }, sid);
}
const app = express();
app.use(express.json());
app.use('/organization', organizationRoutes);
app.use('/employees', employeeRoutes);
app.use(errorHandler);
const listener = await new Promise<import('http').Server>((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const address = listener.address();
if (!address || typeof address === 'string') throw new Error('Could not determine test port');
const base = `http://127.0.0.1:${address.port}`;
let checks = 0;
function check(label: string, condition: unknown) { assert.ok(condition, label); checks++; console.log(`ok - ${label}`); }
type Summary = { branches: Array<{ id: string; latitude: number; work_start_time: string; employee_count: number }>; employeeCounts: Array<{ branch_id: string; count: number }>; profiles: Array<{ key: string }>; deviceBranchIds: string[] };
async function get(token?: string, path = '/organization/branches') {
  const response = await fetch(`${base}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
<<<<<<< HEAD
  return { status: response.status, data: ((await response.json()) as any).data as Summary };
=======
  const body = await response.json() as { data: Summary };
  return { status: response.status, data: body.data };
>>>>>>> c1e7d4fb (fix code)
}
try {
  check('branch summaries require authentication', (await get()).status === 401);
  check('branch summaries require branches module access', (await get(tokens.staff)).status === 403);
  const scoped = await get(tokens.branch);
  check('branch module roles see only their branch', scoped.status === 200 && scoped.data.branches.length === 1 && scoped.data.branches[0].id === branchA);
  check('branch employee count excludes deleted employees', scoped.data.employeeCounts.length === 1 && scoped.data.employeeCounts[0].count === 3 && scoped.data.branches[0].employee_count === 3);
  check('branch summaries serialize numeric coordinates', scoped.data.branches[0].latitude === 11.5564);
  check('branch summaries serialize database times', scoped.data.branches[0].work_start_time === '07:30:00');
  check('profile settings are scoped to visible branches', scoped.data.profiles.length === 1 && scoped.data.profiles[0].key === `bu_profile_${branchA}`);
  check('device existence is scoped and deduplicated', scoped.data.deviceBranchIds.length === 1 && scoped.data.deviceBranchIds[0] === branchA);
  check('branch summaries contain no employee records or unrelated settings', !/employee-private|never-return-this-setting|first_name|basic_salary/.test(JSON.stringify(scoped.data)));
  const global = await get(tokens.global);
  check('global admin sees all live branches including empty branches', global.status === 200 && global.data.branches.length === 3 && global.data.branches.some((branch) => branch.id === emptyBranch));
  check('deleted branch profile and devices are excluded', !JSON.stringify(global.data).includes(deletedBranch));
  check('company-wide module role sees all live branches', (await get(tokens.company)).data.branches.length === 3);
  check('a global response cannot populate a branch response', (await get(tokens.branch)).data.branches.length === 1);
  const directoryResponse = await fetch(`${base}/employees/directory?branchId=${branchA}`, { headers: { Authorization: `Bearer ${tokens.branch}` } });
<<<<<<< HEAD
  const directory = ((await directoryResponse.json()) as any).data as Array<Record<string, unknown>>;
=======
  const directoryBody = await directoryResponse.json() as { data: Array<Record<string, unknown>> };
  const directory = directoryBody.data;
>>>>>>> c1e7d4fb (fix code)
  check('projected branch employee directory excludes deleted and other-branch employees', directoryResponse.status === 200 && directory.length === 3 && directory.every((employee) => employee.branch_id === branchA));
  const colleague = directory.find((employee) => employee.id === users.staff);
  check('branch-only access does not expose colleague personal fields', colleague && !('basic_salary' in colleague) && !('phone' in colleague) && !('national_id_number' in colleague));
  check('projected branch employee directory preserves site names', (colleague?.work_locations as { name?: string })?.name === 'Site A');
  await prisma.user_role_assignments.deleteMany({ where: { user_id: users.branch } });
  check('branch role removal takes effect without stale authorization caching', (await get(tokens.branch)).status === 403);
  console.log(`Passed ${checks} branch checks`);
} finally {
  await new Promise<void>((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
}
