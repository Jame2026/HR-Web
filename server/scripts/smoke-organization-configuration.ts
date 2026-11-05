/**
 * Run against a fresh, empty scratch database with SMOKE_DATABASE_URL,
 * SMOKE_ALLOW_SCHEMA_CHANGES=1 and the normal auth environment configured.
 * Creates only the tables needed for organization configuration and terminal commands.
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
const { organizationRoutes } = await import('../routes/organization/organization.routes.js');
const { terminalRoutes } = await import('../routes/attendance/terminal.routes.js');
const { authenticate } = await import('../middleware/auth.middleware.js');
const { employeeRoutes } = await import('../routes/employees/employee.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');
const counts = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`;
if (Number(counts[0].count)) throw new Error('Scratch database must have no public tables');
const sql = execFileSync(process.execPath, [fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url)), 'migrate', 'diff', '--from-empty', '--to-schema-datamodel', fileURLToPath(new URL('../prisma/schema.prisma', import.meta.url)), '--script'], { encoding: 'utf8' });
for (const name of ['branches', 'employees', 'work_locations', 'biometric_devices', 'system_settings', 'app_roles', 'user_role_assignments', 'user_sessions', 'job_statuses', 'audit_logs', 'biometric_device_commands']) {
  const statement = sql.match(new RegExp(`CREATE TABLE "${name}" \\([\\s\\S]*?\\n\\);`))?.[0];
  if (!statement) throw new Error(`Missing scratch table definition for ${name}`);
  await prisma.$executeRawUnsafe(statement);
}
await prisma.$executeRawUnsafe('CREATE UNIQUE INDEX system_settings_key_config_smoke ON system_settings (key)');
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
// Production mounts this subrouter inside the authenticated attendance router.
app.use('/attendance/terminal', authenticate, terminalRoutes);
app.use(errorHandler);
const listener = await new Promise<import('http').Server>((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const address = listener.address();
if (!address || typeof address === 'string') throw new Error('Could not determine test port');
const base = `http://127.0.0.1:${address.port}`;
let checks = 0;
function check(label: string, condition: unknown) { assert.ok(condition, label); checks++; console.log(`ok - ${label}`); }
async function request(method: string, path: string, body?: unknown, token = tokens.company, key: string | null = randomUUID()) {
  const response = await fetch(`${base}${path}`, {
    method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json() as { data?: Record<string, any>; message?: string };
  return { status: response.status, data: payload.data };
}
try {
  const create = { name: 'New BU', location: 'Test', company_name: 'New company', is_biometrics_enabled: true, work_start_time: '08:00' };
  check('authentication required', (await request('POST', '/organization/branches', create, '')).status === 401);
  check('staff cannot write branches', (await request('POST', '/organization/branches', create, tokens.staff)).status === 403);
  check('branch role cannot create company configuration', (await request('POST', '/organization/branches', create, tokens.branch)).status === 403);
  check('idempotency key required', (await request('POST', '/organization/branches', create, tokens.company, null)).status === 400);
  check('unknown actor field refused', (await request('POST', '/organization/branches', { ...create, deleted_by: 'spoof' })).status === 400);
  check('invalid coordinates refused', (await request('POST', '/organization/branches', { ...create, latitude: 91 })).status === 400);
  check('invalid times refused', (await request('POST', '/organization/branches', { ...create, work_start_time: '25:00' })).status === 400);
  const key = randomUUID();
  const [first, retry] = await Promise.all([request('POST', '/organization/branches', create, tokens.company, key), request('POST', '/organization/branches', create, tokens.company, key)]);
  check('concurrent branch creation is idempotent', first.status === 201 && retry.status === 201 && first.data?.id === retry.data?.id);
  const createdId = first.data!.id as string;
  check('branch created exactly once', await prisma.branches.count({ where: { name: create.name } }) === 1);
  check('time serialized as HH:MM:SS', first.data?.work_start_time === '08:00:00');
  check('biometrics setting committed with branch', (await prisma.system_settings.findUnique({ where: { key: `bu_profile_${createdId}` } }))?.value?.includes('"is_biometrics_enabled":true'));
  check('changed payload retry refused', (await request('POST', '/organization/branches', { ...create, name: 'Changed' }, tokens.company, key)).status === 409);
  check('branch role cannot edit own branch configuration', (await request('PATCH', `/organization/branches/${branchA}`, { name: 'Denied' }, tokens.branch)).status === 403);
  const patchKey = randomUUID();
  check('company can edit profile', (await request('PATCH', `/organization/branches/${createdId}`, { company_name: 'Updated', is_biometrics_enabled: false }, tokens.company, patchKey)).status === 200);
  const profile = await prisma.system_settings.findUnique({ where: { key: `bu_profile_${createdId}` } });
  check('profile updates preserve other settings and false values', profile?.value?.includes('Updated') && profile.value.includes('"is_biometrics_enabled":false'));
  check('branch can read own schedule', (await request('GET', `/organization/branches/${branchA}/schedule`, undefined, tokens.branch)).status === 200);
  check('cross-branch schedule read denied', (await request('GET', `/organization/branches/${branchB}/schedule`, undefined, tokens.branch)).status === 403);
  const schedule = { work_start_time: '07:15', break_start_time: null, auto_checkout_time: '19:00', is_auto_checkout_enabled: false, is_four_punch_enabled: false };
  check('branch role cannot change branch-wide schedule', (await request('PUT', `/organization/branches/${branchA}/schedule`, schedule, tokens.branch)).status === 403);
  check('company can save branch and site schedule', (await request('PUT', `/organization/branches/${branchA}/schedule`, schedule)).status === 200);
  const updatedSite = await prisma.work_locations.findUnique({ where: { id: site.id } });
  check('site time updated atomically', updatedSite?.work_start_time?.toISOString().includes('07:15:00'));
  check('site auto-checkout setting propagated', (await prisma.system_settings.findUnique({ where: { key: `site_auto_checkout_enabled_${site.id}` } }))?.value === 'false');
  const scheduleRead = await request('GET', `/organization/branches/${branchA}/schedule`);
  check('schedule retains serialized settings', scheduleRead.data?.auto_checkout_time === '19:00:00' && scheduleRead.data.is_auto_checkout_enabled === false);
  const job = { name: 'Employed', code: 'employed', color: '#64748b', status: 'active', sort_order: 1 };
  check('branch role cannot create shared job status', (await request('POST', '/organization/job-statuses', job, tokens.branch)).status === 403);
  const jobKey = randomUUID();
  const [jobA, jobB] = await Promise.all([request('POST', '/organization/job-statuses', job, tokens.company, jobKey), request('POST', '/organization/job-statuses', job, tokens.company, jobKey)]);
  check('job create is idempotent', jobA.status === 201 && jobA.data?.id === jobB.data?.id);
  const jobId = jobA.data!.id as string;
  check('job metadata persists without missing columns', jobA.data?.code === job.code && jobA.data.color === job.color && jobA.data.status === 'active');
  check('job status can be disabled', (await request('PATCH', `/organization/job-statuses/${jobId}`, { status: 'disabled' })).data?.status === 'disabled');
  const foreignJob = await prisma.job_statuses.create({ data: { name: 'Foreign', branch_id: branchB } });
  const scopedJobs = await request('GET', '/organization/job-statuses', undefined, tokens.branch);
  check('job reads include shared statuses but exclude foreign-branch rows', Array.isArray(scopedJobs.data) && scopedJobs.data.some((row) => row.id === jobId) && !scopedJobs.data.some((row) => row.id === foreignJob.id));
  check('job soft deletion works', (await request('DELETE', `/organization/job-statuses/${jobId}`)).status === 200 && Boolean((await prisma.job_statuses.findUnique({ where: { id: jobId } }))?.deleted_at));
  const device = await prisma.biometric_devices.findFirstOrThrow({ where: { branch_id: branchA } });
  check('raw device commands refused by reused terminal endpoint', (await request('POST', `/attendance/terminal/devices/${device.id}/sync-users`, { command: 'CLEAR DATA' }, tokens.global)).status === 400);
  check('branches access alone cannot operate terminal', (await request('POST', `/attendance/terminal/devices/${device.id}/sync-users`, {}, tokens.company)).status === 403);
  await prisma.employees.updateMany({ where: { branch_id: branchA, deleted_at: null }, data: { status: 'inactive' } });
  await prisma.employees.update({ where: { id: users.staff }, data: { status: 'active', biometric_user_id: '007' } });
  check('terminal sync uses server-generated commands', (await request('POST', `/attendance/terminal/devices/${device.id}/sync-users`, {}, tokens.global)).status === 200);
  const command = await prisma.biometric_device_commands.findFirst({ where: { device_serial: device.device_serial } });
  check('queued command has normalized numeric PIN', command?.command.startsWith('DATA UPDATE USERINFO PIN=7\t'));
  await prisma.$executeRawUnsafe(`CREATE FUNCTION fail_config_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.entity_type = 'organization_config_request' THEN RAISE EXCEPTION 'smoke audit failure'; END IF; RETURN NEW; END $$`);
  await prisma.$executeRawUnsafe('CREATE TRIGGER fail_config_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION fail_config_audit()');
  const before = await prisma.branches.count();
  check('audit failure returns failure', (await request('POST', '/organization/branches', { name: 'Must roll back', location: 'Test' })).status === 500);
  check('audit failure rolls back branch and profile', await prisma.branches.count() === before && await prisma.system_settings.count({ where: { value: { contains: 'Must roll back' } } }) === 0);
  await prisma.$executeRawUnsafe('DROP TRIGGER fail_config_audit ON audit_logs');
  check('branch soft deletion works', (await request('DELETE', `/organization/branches/${createdId}`)).status === 200 && Boolean((await prisma.branches.findUnique({ where: { id: createdId } }))?.deleted_at));
  check('deleted branch cannot be updated', (await request('PATCH', `/organization/branches/${createdId}`, { name: 'No resurrection' })).status === 404);
  const receipts = await prisma.audit_logs.findMany({ where: { entity_type: 'organization_config_request' } });
  check('audit actor is session-derived', receipts.length > 0 && receipts.every((row) => row.actor_name === 'company@test.local'));
  console.log(`Passed ${checks} configuration checks`);
} finally {
  await new Promise<void>((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
}
