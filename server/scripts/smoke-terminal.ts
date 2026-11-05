/**
 * Temporary HTTP smoke test for the attendance terminal admin API (/attendance/terminal).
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
const { attendanceRoutes } = await import('../routes/attendance/attendance.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');

const ADMIN = '11111111-1111-4111-8111-111111111111';
const TECH = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const E1 = 'e1000000-0000-4000-8000-000000000001';
const E2 = 'e1000000-0000-4000-8000-000000000002';
const E3 = 'e1000000-0000-4000-8000-000000000003';
const E4 = 'e1000000-0000-4000-8000-000000000004';
const E5 = 'e1000000-0000-4000-8000-000000000005';
const USERS = [ADMIN, TECH, STAFF];
const EMAILS = ['admin@test.local', 'tech@test.local', 'staff@test.local'];
const PEOPLE = [...USERS, E1, E2, E3, E4, E5];
const ROLE_IDS = [961, 962, 963];
const B1 = '66666666-6666-4666-8666-666666666666';
const B2 = '77777777-7777-4777-8777-777777777777';
const L1 = '88888888-8888-4888-8888-888888888888';
const D1 = 'd1000000-0000-4000-8000-000000000001';
const D2 = 'd1000000-0000-4000-8000-000000000002';
const SERIALS = ['SMOKE-SN1', 'SMOKE-SN2', 'SMOKE-SN3'];
const sid = (i: number) => `55555555-5555-4555-8555-55555555559${i}`;

let failures = 0;
function check(name: string, cond: unknown, extra?: unknown) {
  if (cond) console.log(`ok   - ${name}`);
  else { failures++; console.log(`FAIL - ${name}`, extra ?? ''); }
}

if (await prisma.employees.count() !== 0) {
  await prisma.$disconnect();
  throw new Error('Smoke test requires a scratch database with an empty employees table');
}
await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name, location) VALUES ('${B1}', 'Main', ''), ('${B2}', 'Other', '')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.work_locations (id, branch_id, name) VALUES ('${L1}', '${B1}', 'Site A')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, branch_id, employee_code, status, biometric_user_id, default_work_location_id) VALUES
  ('${ADMIN}', 'Ada', 'Admin', '${EMAILS[0]}', null, 'T0', 'active', null, null), ('${TECH}', 'Tek', 'Tech', '${EMAILS[1]}', '${B1}', 'T1', 'resigned', null, null),
  ('${STAFF}', 'Sam', 'Staff', '${EMAILS[2]}', '${B1}', 'T2', 'resigned', null, null),
  ('${E1}', 'Dara', 'Sok', 'e1@test.local', '${B1}', 'E1', 'active', '007', '${L1}'), ('${E2}', 'Bopha', 'Kim', 'e2@test.local', '${B1}', 'E2', 'active', null, '${L1}'),
  ('${E3}', 'Vann', 'Chea', 'e3@test.local', '${B2}', 'E3', 'active', '5', null), ('${E4}', 'Rith', 'Ny', 'e4@test.local', '${B1}', 'E4', 'probation', 'KPT 9', null),
  ('${E5}', 'Lina', 'Ou', 'e5@test.local', '${B1}', 'E5', 'onboarding', null, null)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, name, branch_id, allowed_modules, is_admin) VALUES
  (961, 'Super Admin', null, '{}', true), (962, 'Branch Terminal', '${B1}', '{terminal}', false), (963, 'Staff', '${B1}', '{dashboard}', false)`);
for (let i = 0; i < 3; i++) {
  await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${USERS[i]}', '${EMAILS[i]}', ${ROLE_IDS[i]})`);
  await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${sid(i)}', '${USERS[i]}', 't${i}', now() + interval '1 hour')`);
}
await prisma.$executeRawUnsafe(`INSERT INTO public.biometric_devices (id, branch_id, work_location_id, device_name, device_serial) VALUES
  ('${D1}', '${B1}', '${L1}', 'Main gate', '${SERIALS[0]}'), ('${D2}', '${B2}', null, 'Other gate', '${SERIALS[1]}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.biometric_device_commands (device_serial, command) VALUES ('${SERIALS[1]}', 'DATA QUERY USERINFO')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.webauthn_credentials (employee_id, credential_id, public_key, device_label) VALUES ('${E1}', 'cred-e1', 'pk', 'Dara phone'), ('${E3}', 'cred-e3', 'pk', 'Vann phone')`);

const app = express();
app.use(express.json());
app.use('/attendance', attendanceRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}/attendance/terminal`;
const [admin, tech, staff] = await Promise.all(USERS.map((id, i) => tokenService.signAccessToken({ id, email: EMAILS[i] }, sid(i))));
async function call(method: string, path: string, token: string, body?: object) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json().catch(() => ({})) as { data?: any; error?: any; message?: string } };
}
const cmds = (serial: string) => prisma.biometric_device_commands.findMany({ where: { device_serial: serial }, orderBy: { id: 'asc' } });
const ids = (rows: any[] | undefined) => (rows || []).map((r) => r.id).sort();

try {
  check('staff without the terminal module are refused', (await call('GET', '/overview', staff)).status === 403);
  const view = await call('GET', '/overview', tech);
  check('branch role sees only its devices', view.status === 200 && ids(view.body.data?.devices).join() === D1, view.body);
  check('branch role sees only its active employees', ids(view.body.data?.employees).join() === [E1, E2, E4, E5].sort().join());
  check('branch role sees only its devices\' commands', (view.body.data?.commands || []).length === 0);
  check('branch role cannot ask for another branch', (await call('GET', `/overview?branchId=${B2}`, tech)).status === 403);
  const all = await call('GET', '/overview', admin);
  check('admin sees every device and command', ids(all.body.data?.devices).join() === [D1, D2].sort().join() && all.body.data?.commands?.length === 1);

  const base = { device_name: 'New', device_serial: SERIALS[2], device_port: 4370 };
  check('branch role cannot add a terminal to another branch', (await call('POST', '/devices', tech, { ...base, branch_id: B2 })).status === 403);
  check('bad serials are rejected', (await call('POST', '/devices', tech, { ...base, device_serial: 'a b\nC' })).status === 400);
  const created = await call('POST', '/devices', tech, base);
  check('branch role adds a terminal to its branch', created.status === 201 && created.body.data?.branch_id === B1, created.body);
  check('duplicate serial is a conflict', (await call('POST', '/devices', admin, { ...base, branch_id: B1 })).status === 409);
  check('site must belong to the branch', (await call('PATCH', `/devices/${created.body.data?.id}`, admin, { ...base, branch_id: B2, work_location_id: L1 })).status === 400);
  check('branch role cannot edit another branch\'s terminal', (await call('PATCH', `/devices/${D2}`, tech, { ...base, device_serial: SERIALS[1] })).status === 403);

  const noPin = await call('POST', `/devices/${D1}/sync-users`, tech, {});
  check('sync stops when someone has no Device User ID', noPin.status === 400 && /Bopha Kim/.test(JSON.stringify(noPin.body)) && (await cmds(SERIALS[0])).length === 0, noPin.body);
  check('Device User ID must be a safe format', (await call('PATCH', `/employees/${E2}/device-user-id`, tech, { biometric_user_id: '1\n2' })).status === 400);
  check('Device User IDs are unique', (await call('PATCH', `/employees/${E2}/device-user-id`, tech, { biometric_user_id: '007' })).status === 409);
  check('cannot set another branch\'s employee', (await call('PATCH', `/employees/${E3}/device-user-id`, tech, { biometric_user_id: '77' })).status === 403);
  check('branch role sets a Device User ID', (await call('PATCH', `/employees/${E2}/device-user-id`, tech, { biometric_user_id: '12' })).status === 200);
  const one = await call('POST', `/devices/${D1}/sync-users`, tech, { employeeIds: [E1] });
  const sent = await cmds(SERIALS[0]);
  check('sync queues server-built profiles', one.status === 200 && sent.length === 1 && sent[0].command === 'DATA UPDATE USERINFO PIN=7\tName=Sok Dara\tPri=0\tPasswd=\tCard=\tGrp=1', sent.map((c) => c.command));
  check('employees outside scope are not synced', (await call('POST', `/devices/${D1}/sync-users`, tech, { employeeIds: [E3] })).status === 400);

  check('remove-user rejects command text', (await call('POST', `/devices/${D1}/remove-user`, tech, { pin: '1\r\nCLEAR DATA' })).status === 400);
  await call('POST', `/devices/${D1}/remove-user`, tech, { pin: '007' });
  check('remove-user queues a delete', (await cmds(SERIALS[0])).at(-1)?.command === 'DATA DELETE USERINFO PIN=7');

  const enroll = await call('POST', `/devices/${D1}/enroll-fingerprint`, tech, { employeeId: E1, fingerId: 6 });
  check('enrollment queues profile and ENROLL_FP', enroll.status === 200 && (await cmds(SERIALS[0])).at(-1)?.command === 'ENROLL_FP PIN=7&FID=6&RETRY=3');
  check('finger index must be 0-9', (await call('POST', `/devices/${D1}/enroll-fingerprint`, tech, { employeeId: E1, fingerId: 12 })).status === 400);
  check('enrollment needs a numeric Device User ID', (await call('POST', `/devices/${D1}/enroll-fingerprint`, tech, { employeeId: E4, fingerId: 1 })).status === 400);

  check('branch role cannot migrate to another branch\'s terminal', (await call('POST', '/migrate', tech, { sourceDeviceId: D1, targetDeviceId: D2, deleteFromSource: true })).status === 403);
  const beforeSource = (await cmds(SERIALS[0])).length;
  const mig = await call('POST', '/migrate', admin, { sourceDeviceId: D1, targetDeviceId: D2, deleteFromSource: true });
  const target = await cmds(SERIALS[1]);
  check('admin migration queues adds on target and deletes on source', mig.status === 200 && mig.body.data?.users === 2 && target.filter((c) => c.command.startsWith('DATA UPDATE')).length === 2
    && (await cmds(SERIALS[0])).length === beforeSource + 2, { status: mig.status, body: mig.body });

  const pins = await call('POST', '/auto-assign-pins', tech);
  const e5 = await prisma.employees.findUnique({ where: { id: E5 }, select: { biometric_user_id: true } });
  const e4 = await prisma.employees.findUnique({ where: { id: E4 }, select: { biometric_user_id: true } });
  check('auto-assign continues after the highest ID company-wide', pins.status === 200 && e5?.biometric_user_id === '013' && e4?.biometric_user_id === '014', { body: pins.body, e5, e4 });

  const passkeys = await call('GET', '/device-identities', tech);
  check('passkeys are limited to the branch', passkeys.status === 200 && (passkeys.body.data || []).map((r: any) => r.employee_id).join() === E1, passkeys.body);

  const all3 = await prisma.biometric_device_commands.findMany({ where: { device_serial: { in: SERIALS } } });
  check('no queued command contains a line break', all3.every((c) => !/[\r\n]/.test(c.command)));
  const ping = await call('POST', `/devices/${D1}/ping`, tech);
  check('ping marks the terminal online', ping.status === 200 && ping.body.data?.online === true);
  check('branch role removes its terminal', (await call('DELETE', `/devices/${created.body.data?.id}`, tech)).status === 200);
  check('terminal actions are audited', await prisma.audit_logs.count({ where: { module: 'terminal', actor_name: { in: EMAILS } } }) >= 8);
} finally {
  server.close();
  await prisma.audit_logs.deleteMany({ where: { actor_name: { in: EMAILS } } });
  await prisma.biometric_device_commands.deleteMany({ where: { device_serial: { in: SERIALS } } });
  await prisma.biometric_devices.deleteMany({ where: { device_serial: { in: SERIALS } } });
  await prisma.$executeRawUnsafe(`DELETE FROM public.webauthn_credentials WHERE credential_id IN ('cred-e1', 'cred-e3')`);
  await prisma.user_sessions.deleteMany({ where: { user_id: { in: USERS } } });
  await prisma.user_role_assignments.deleteMany({ where: { role_id: { in: ROLE_IDS } } });
  await prisma.app_roles.deleteMany({ where: { id: { in: ROLE_IDS } } });
  await prisma.employees.deleteMany({ where: { id: { in: PEOPLE } } });
  await prisma.work_locations.deleteMany({ where: { id: L1 } });
  await prisma.branches.deleteMany({ where: { id: { in: [B1, B2] } } });
  await prisma.$disconnect();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
