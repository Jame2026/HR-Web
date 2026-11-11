/**
 * Temporary smoke test for web/mobile clock-in and clock-out (services/self-attendance.service.ts and
 * POST /attendance/check-in, /check-out, GET /attendance/my-site).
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
const { attendanceRoutes } = await import('../modules/attendance/routes/attendance.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../modules/auth/services/token.service.js');
const self = await import('../modules/attendance/services/self-attendance.service.js');

const EMP = '11111111-1111-4111-8111-111111111111';
const SITE_EMP = '22222222-2222-4222-8222-222222222222';
const HTTP_EMP = '33333333-3333-4333-8333-333333333333';
const PEOPLE = [EMP, SITE_EMP, HTTP_EMP];
const BRANCH = '66666666-6666-4666-8666-666666666666';
const SITE = '88888888-8888-4888-8888-888888888888';
const SID = '55555555-5555-4555-8555-555555555591';
const NOEMP_SID = '55555555-5555-4555-8555-555555555592';
const NOEMP_USER = '99999999-9999-4999-8999-999999999999';
const SETTING_KEYS = ['working_days', 'late_grace_minutes', 'timezone', 'schedule_templates'];
// Instants in Asia/Phnom_Penh (UTC+7).
const at = (ymd: string, hhmm: string) => new Date(`${ymd}T${hhmm}:00+07:00`);
const MON = '2026-11-02';

let failures = 0;
function check(name: string, cond: unknown, extra?: unknown) {
  if (cond) console.log(`ok   - ${name}`);
  else { failures++; console.log(`FAIL - ${name}`, extra ?? ''); }
}
async function rejects(fn: () => Promise<unknown>, status: number, text?: RegExp) {
  try { await fn(); return false; } catch (error: any) { return error?.statusCode === status && (!text || text.test(error.message)); }
}

if (await prisma.employees.count() !== 0) {
  await prisma.$disconnect();
  throw new Error('Smoke test requires a scratch database with an empty employees table');
}
await prisma.system_settings.deleteMany({ where: { key: { in: SETTING_KEYS } } });
await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name, location, work_start_time, work_end_time, late_grace_minutes) VALUES ('${BRANCH}', 'Main', '', '07:45', '16:45', 5)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.work_locations (id, branch_id, name, work_start_time, work_end_time, break_start_time, break_end_time) VALUES ('${SITE}', '${BRANCH}', 'Site A', '09:00', '18:00', '12:00', '13:00')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, branch_id, employee_code, default_work_location_id) VALUES
  ('${EMP}', 'Ana', 'Clock', 'ana@test.local', '${BRANCH}', 'A1', null), ('${SITE_EMP}', 'Sok', 'Site', 'site@test.local', '${BRANCH}', 'A2', '${SITE}'),
  ('${HTTP_EMP}', 'Hed', 'Http', 'http@test.local', '${BRANCH}', 'A3', null)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${SID}', '${HTTP_EMP}', 'sa', now() + interval '1 hour'), ('${NOEMP_SID}', '${NOEMP_USER}', 'sb', now() + interval '1 hour')`);

const app = express();
app.use(express.json());
app.use('/attendance', attendanceRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}`;
const token = await tokenService.signAccessToken({ id: HTTP_EMP, email: 'http@test.local' }, SID);
const noEmpToken = await tokenService.signAccessToken({ id: NOEMP_USER, email: 'noemp@test.local' }, NOEMP_SID);
async function call(method: string, path: string, tok: string, body?: object) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json().catch(() => ({})) as { data?: any } };
}
const today = (id: string, ymd = MON) => prisma.attendance_records.findFirst({ where: { employee_id: id, date: new Date(`${ymd}T00:00:00Z`) } });

try {
  const inRes = await self.checkIn(EMP, { notes: 'traffic' }, at(MON, '08:05'));
  const rec = await today(EMP);
  check('clock-in uses the server time in the configured zone', inRes.time === '08:05:00' && rec?.clock_in?.toISOString().slice(11, 19) === '08:05:00');
  check('late by 20 minutes against branch start 07:45 (grace 5)', rec?.status === 'late' && rec.late_minutes === 20, rec);
  check('no site: work location is empty', rec?.work_location_id === null);
  check('second check-in is refused', await rejects(() => self.checkIn(EMP, {}, at(MON, '08:10')), 409));

  check('early check-out without a reason is refused', await rejects(() => self.checkOut(EMP, {}, at(MON, '16:00')), 400, /reason for early check-out/));
  check('a whitespace-only reason is refused', await rejects(() => self.checkOut(EMP, { earlyReason: '   ' }, at(MON, '16:00')), 400));
  const reason = 'doctor';
  const outRes = await self.checkOut(EMP, { earlyReason: reason }, at(MON, '16:00'));
  const done = await today(EMP);
  check('a short reason is accepted', outRes.earlyLeave === true && Boolean(done?.clock_out));
  check('check-out stores early minutes and hours minus lunch', done?.early_leave_minutes === 45 && Number(done?.hours_worked) === 6.92, { early: done?.early_leave_minutes, hours: done?.hours_worked });
  check('early reason is appended to the notes', done?.notes === `traffic\nEarly checkout reason: ${reason}` && outRes.earlyLeave === true);
  check('second check-out is refused', await rejects(() => self.checkOut(EMP, {}, at(MON, '17:00')), 409));

  const siteIn = await self.checkIn(SITE_EMP, {}, at(MON, '09:10'));
  const siteRec = await today(SITE_EMP);
  check('site hours apply (09:00 start, grace 15 from defaults)', siteIn.record.status === 'ontime' && siteRec?.late_minutes === 0 && siteRec?.work_location_id === SITE, siteRec);

  check('Sunday check-in is accepted', Boolean((await self.checkIn(EMP, {}, at('2026-11-08', '08:00'))).record.clock_in));
  await prisma.system_settings.create({ data: { key: 'working_days', value: '[1,2,3,4,5]' } });
  check('Saturday check-in is accepted despite weekday-only settings', Boolean((await self.checkIn(EMP, {}, at('2026-11-07', '08:00'))).record.clock_in));
  await prisma.system_settings.deleteMany({ where: { key: 'working_days' } });

  const TUE = '2026-11-03';
  check('16-minute late arrival requires a reason with a 15-minute grace period', await rejects(() => self.checkIn(SITE_EMP, {}, at(TUE, '09:16')), 400, /reason for late check-in/));
  check('late arrival rejects a whitespace-only reason', await rejects(() => self.checkIn(SITE_EMP, { notes: '   ' }, at(TUE, '09:16')), 400));
  const lateArrival = await self.checkIn(SITE_EMP, { notes: 'Traffic' }, at(TUE, '09:16'));
  check('late arrival accepts and saves a short reason', lateArrival.record.status === 'late' && lateArrival.record.notes === 'Traffic');
  const withinGrace = await self.checkIn(SITE_EMP, {}, at('2026-11-06', '09:15'));
  check('15-minute arrival stays within grace without a reason', withinGrace.record.status === 'ontime');
  await prisma.$executeRawUnsafe(`INSERT INTO public.attendance_records (employee_id, date, clock_in, status, deleted_at, deleted_by) VALUES ('${EMP}', '${TUE}', '07:00', 'ontime', now(), 'hr@test.local')`);
  await self.checkIn(EMP, {}, at(TUE, '07:40'));
  const revived = await today(EMP, TUE);
  check('a removed record for today is replaced', revived?.deleted_at === null && revived?.clock_in?.toISOString().slice(11, 16) === '07:40' && revived.status === 'ontime', revived);

  const WED = '2026-11-04';
  const results = await Promise.allSettled([self.checkIn(SITE_EMP, {}, at(WED, '09:00')), self.checkIn(SITE_EMP, {}, at(WED, '09:00'))]);
  check('simultaneous check-ins: one succeeds, one is refused', results.filter((r) => r.status === 'fulfilled').length === 1 && results.some((r) => r.status === 'rejected' && (r.reason as any)?.statusCode === 409), results.map((r) => r.status));

  const THU = '2026-11-05';
  await prisma.$executeRawUnsafe(`INSERT INTO public.tasks (title, assigned_to, assigned_by, is_outside_work, due_date, work_status) VALUES ('Client visit', '${SITE_EMP}', '${EMP}', true, '${THU}', 'checked_in')`);
  check('an open outside-work task blocks office check-in', await rejects(() => self.checkIn(SITE_EMP, {}, at(THU, '09:00')), 409, /outside work/));

  const site = await call('GET', '/attendance/my-site', token);
  check('my-site returns the branch schedule', site.status === 200 && site.body.data?.site?.work_start_time === '07:45' && site.body.data?.defaultWorkLocationId === null, site.body);
  check('an account without an employee record cannot clock in', (await call('POST', '/attendance/check-in', noEmpToken, {})).status === 403);
  const forged = await call('POST', '/attendance/check-in', token, { employee_id: EMP, clock_in: '06:00', status: 'ontime', late_minutes: 0, notes: 'HTTP smoke check-in' });
  const mine = await prisma.attendance_records.findFirst({ where: { employee_id: HTTP_EMP } });
  check('client-sent time, status and employee are ignored', (forged.status === 201 && mine?.clock_in?.toISOString().slice(11, 16) !== '06:00' && mine?.employee_id === HTTP_EMP)
    || (forged.status === 400 && /working day/.test(JSON.stringify(forged.body)) && !mine), { status: forged.status, body: forged.body });
} finally {
  server.close();
  await prisma.tasks.deleteMany({ where: { assigned_to: { in: PEOPLE } } });
  await prisma.attendance_records.deleteMany({ where: { employee_id: { in: PEOPLE } } });
  await prisma.user_sessions.deleteMany({ where: { id: { in: [SID, NOEMP_SID] } } });
  await prisma.employees.deleteMany({ where: { id: { in: PEOPLE } } });
  await prisma.work_locations.deleteMany({ where: { id: SITE } });
  await prisma.branches.deleteMany({ where: { id: BRANCH } });
  await prisma.system_settings.deleteMany({ where: { key: { in: SETTING_KEYS } } });
  await prisma.$disconnect();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
