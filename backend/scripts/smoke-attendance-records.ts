/**
 * Temporary HTTP smoke test for the attendance record CRUD endpoints (step 15).
 * Requires SMOKE_DATABASE_URL / SMOKE_DIRECT_URL pointing at a scratch DB and SMOKE_ALLOW_SCHEMA_CHANGES=1.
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

const EMP = '11111111-1111-4111-8111-111111111111';
const SID = '55555555-5555-4555-8555-555555555551';
const STAFF = '22222222-2222-4222-8222-222222222222';
const STAFF_SID = '55555555-5555-4555-8555-555555555552';
const BRANCH = '66666666-6666-4666-8666-666666666666';
const OTHER_BRANCH = '77777777-7777-4777-8777-777777777777';
const OTHER_EMP = '33333333-3333-4333-8333-333333333333';

let failures = 0;
function check(name: string, cond: unknown, extra?: unknown) {
  if (cond) console.log(`ok   - ${name}`);
  else { failures++; console.log(`FAIL - ${name}`, extra ?? ''); }
}

const existingTables = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`;
if (Number(existingTables[0].count) !== 0) {
  await prisma.$disconnect();
  throw new Error('Smoke test requires a fresh scratch database with no public tables');
}
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.employees (id uuid PRIMARY KEY, first_name text, last_name text, display_name text, full_name text, email text, role text, branch_id uuid, reports_to uuid, line_manager text, status text NOT NULL DEFAULT 'active', deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`ALTER TABLE public.employees ADD COLUMN department text, ADD COLUMN avatar_url text`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.branches (id uuid PRIMARY KEY, name text NOT NULL)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.overtime_records (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), employee_id uuid NOT NULL, branch_id uuid, overtime_type text NOT NULL DEFAULT 'Normal', from_date date NOT NULL, to_date date NOT NULL, time_in time NOT NULL, time_out time NOT NULL, break_minutes integer NOT NULL DEFAULT 0, overtime_hours numeric(5,2) NOT NULL DEFAULT 0, reason text NOT NULL DEFAULT '', remark text, attachment_url text, attachment_name text, status text NOT NULL DEFAULT 'pending', approved_by uuid, approved_at timestamptz, rejection_reason text, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.app_roles (id bigserial PRIMARY KEY, branch_id uuid, is_admin boolean NOT NULL DEFAULT false, allowed_modules text[] NOT NULL DEFAULT '{}', attendance_view_own_branch boolean NOT NULL DEFAULT false, attendance_view_all_employees boolean NOT NULL DEFAULT false)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_role_assignments (id bigserial PRIMARY KEY, user_id uuid, email text NOT NULL, role_id bigint REFERENCES public.app_roles(id), deleted_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.user_sessions (id uuid PRIMARY KEY, user_id uuid NOT NULL, refresh_token_hash varchar(128) NOT NULL, user_agent text, ip text, expires_at timestamptz NOT NULL, revoked_at timestamptz, rotated_at timestamptz, created_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.attendance_records (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), employee_id uuid NOT NULL, date date NOT NULL, clock_in time, clock_out time, status text NOT NULL DEFAULT 'ontime', late_minutes integer, hours_worked numeric(5,2), notes text, created_at timestamptz NOT NULL DEFAULT now(), early_leave_minutes integer NOT NULL DEFAULT 0, deleted_at timestamptz, deleted_by text, work_location_id uuid, break_out time, break_in time, clock_in_accuracy_m float8, clock_in_branch_id uuid, clock_in_latitude float8, clock_in_longitude float8, clock_out_accuracy_m float8, clock_out_branch_id uuid, clock_out_latitude float8, clock_out_longitude float8, current_status text, early_checkout_reason text, shift_id uuid)`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.audit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), module text NOT NULL, action text NOT NULL, entity_type text, entity_id uuid, actor_name text, actor_role text, description text, metadata jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), branch_id uuid)`);

await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, role, branch_id) VALUES ('${EMP}','Smoke','Admin','smoke.emp@test.local','Admin','${BRANCH}'), ('${STAFF}','Smoke','Staff','smoke.staff@test.local','Staff','${BRANCH}'), ('${OTHER_EMP}','Other','Employee','other@test.local','Staff','${OTHER_BRANCH}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name) VALUES ('${BRANCH}','Branch A'), ('${OTHER_BRANCH}','Branch B')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.overtime_records (employee_id, branch_id, from_date, to_date, time_in, time_out, overtime_hours, reason) VALUES ('${STAFF}','${BRANCH}', DATE '2026-10-30', DATE '2026-10-30', TIME '18:00', TIME '20:00', 2, 'test'), ('${OTHER_EMP}','${OTHER_BRANCH}', DATE '2026-10-30', DATE '2026-10-30', TIME '18:00', TIME '20:00', 2, 'test')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, branch_id, is_admin) VALUES (1, '${BRANCH}', true)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${EMP}', 'smoke.emp@test.local', 1)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${SID}','${EMP}','smoke',now() + interval '1 hour'), ('${STAFF_SID}','${STAFF}','smoke-staff',now() + interval '1 hour')`);

const app = express();
app.use(express.json());
app.use('/attendance', attendanceRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const s = app.listen(4101, () => resolve(s));
});
const token = await tokenService.signAccessToken({ id: EMP, email: 'smoke.emp@test.local' }, SID);
const staffToken = await tokenService.signAccessToken({ id: STAFF, email: 'smoke.staff@test.local' }, STAFF_SID);

async function call(method: string, path: string, body?: object, accessToken = token) {
  const res = await fetch(`http://127.0.0.1:4101/attendance${path}`, {
    method,
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() as { data?: { id?: string; status?: string; late_minutes?: number; clock_in?: string | null } } };
}

const today = new Date().toISOString().slice(0, 10);
const old = '2000-01-01';

const unauth = await fetch(`http://127.0.0.1:4101/attendance/records`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
check('unauthenticated create rejected', unauth.status === 401);

const invalid = await call('POST', '/records', { employee_id: EMP, date: 'nope', status: 'ontime' });
check('invalid body rejected with 400', invalid.status === 400, invalid.body);

const staffWrite = await call('POST', '/records', { employee_id: STAFF, date: today, status: 'ontime' }, staffToken);
check('staff cannot create manual attendance records', staffWrite.status === 403, staffWrite.body);
const crossBranch = await call('POST', '/records', { employee_id: OTHER_EMP, date: today, status: 'ontime' });
check('branch administrator cannot edit another branch', crossBranch.status === 403, crossBranch.body);
const staffTimeLog = await call('POST', '/time-log', { employeeId: STAFF, date: today, logType: 'in', time24h: '09:00' }, staffToken);
check('staff cannot write manual time logs', staffTimeLog.status === 403, staffTimeLog.body);
const invalidTime = await call('POST', '/time-log', { employeeId: EMP, date: today, logType: 'in', time24h: '25:70' });
check('invalid clock time is rejected', invalidTime.status === 400, invalidTime.body);
const crossBranchRead = await call('GET', `/time-log?employeeId=${OTHER_EMP}&date=${today}`);
check('branch administrator cannot read another branch time log', crossBranchRead.status === 403, crossBranchRead.body);
const staffOwnRead = await call('GET', `/time-log?employeeId=${STAFF}&date=${today}`, undefined, staffToken);
check('staff can read own time log', staffOwnRead.status === 200, staffOwnRead.body);
const overtime = await call('GET', '/overtime');
const overtimeRows = (overtime.body as unknown as { data?: Array<{ employee_id: string; time_in: string; overtime_hours: number }> }).data || [];
check('branch administrator sees only their branch overtime', overtime.status === 200 && overtimeRows.length === 1 && overtimeRows[0].employee_id === STAFF && overtimeRows[0].time_in === '18:00:00' && overtimeRows[0].overtime_hours === 2, overtime.body);
const otherBranchOvertime = await call('GET', `/overtime?branchId=${OTHER_BRANCH}`);
check('branch administrator cannot select another branch overtime', otherBranchOvertime.status === 403, otherBranchOvertime.body);
const staffOvertime = await call('GET', '/overtime', undefined, staffToken);
const staffRows = (staffOvertime.body as unknown as { data?: Array<{ employee_id: string }> }).data || [];
check('staff overtime is limited to own records', staffOvertime.status === 200 && staffRows.length === 1 && staffRows[0].employee_id === STAFF, staffOvertime.body);
const forbiddenOvertime = await call('GET', `/overtime?employeeId=${OTHER_EMP}`, undefined, staffToken);
check('staff cannot request another branch overtime', forbiddenOvertime.status === 403, forbiddenOvertime.body);

const created = await call('POST', '/records', { employee_id: EMP, date: today, clock_in: '08:55', status: 'ontime' });
check('record created', created.status === 201 && created.body?.data?.id, created.body);
const recordId = created.body?.data?.id as string;

const dup = await call('POST', '/records', { employee_id: EMP, date: today, clock_in: '09:00', status: 'late' });
check('duplicate record rejected with 409', dup.status === 409, dup.body);

const updated = await call('PATCH', `/records/${recordId}`, { clock_in: '09:12', clock_out: '17:30', status: 'late', late_minutes: 12 });
check('record updated', updated.status === 200 && updated.body?.data?.status === 'late' && updated.body?.data?.late_minutes === 12, updated.body);

const oldRec = await call('POST', '/records', { employee_id: EMP, date: old, clock_in: '08:00', status: 'ontime' });
check('old record created for lock test', oldRec.status === 201, oldRec.body);
const delOld = await call('DELETE', `/records/${oldRec.body?.data?.id}`);
check('records older than 24h are locked', delOld.status === 400, delOld.body);

const del = await call('DELETE', `/records/${recordId}`);
check('record soft-deleted and reset to absent', del.status === 200 && del.body?.data?.status === 'absent' && !del.body?.data?.clock_in, del.body);

const delAgain = await call('DELETE', `/records/${recordId}`);
check('second delete returns 404', delAgain.status === 404, delAgain.body);

const audits = await prisma.$queryRawUnsafe<Array<{ action: string }>>(`SELECT action FROM public.audit_logs WHERE module = 'attendance' ORDER BY created_at`);
check('audit trail records create/update/delete', audits.length === 4 && audits.map((a) => a.action).join(',') === 'created,updated,created,deleted', audits);

await prisma.$disconnect();
server.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
