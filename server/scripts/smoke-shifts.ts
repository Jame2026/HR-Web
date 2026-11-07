/**
 * Temporary HTTP smoke test for /reference/managed-shifts (shift scheduling and master shifts).
 * Requires SMOKE_DATABASE_URL / SMOKE_DIRECT_URL pointing at a scratch DB and SMOKE_ALLOW_SCHEMA_CHANGES=1.
 */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') {
  throw new Error('Set SMOKE_DATABASE_URL to an isolated scratch database and SMOKE_ALLOW_SCHEMA_CHANGES=1');
}
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DIRECT_URL || process.env.SMOKE_DATABASE_URL;

const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { shiftRoutes } = await import('../modules/attendance/routes/shifts.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../modules/auth/services/token.service.js');

const HQ_ADMIN = '11111111-1111-4111-8111-111111111111';
const SCHEDULER = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const OTHER_STAFF = '44444444-4444-4444-8444-444444444444';
const BRANCH = '66666666-6666-4666-8666-666666666666';
const OTHER_BRANCH = '77777777-7777-4777-8777-777777777777';
const SID = { admin: '55555555-5555-4555-8555-555555555551', scheduler: '55555555-5555-4555-8555-555555555552', staff: '55555555-5555-4555-8555-555555555553' };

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
await prisma.$executeRawUnsafe(`CREATE TABLE public.branches (id uuid PRIMARY KEY, name text NOT NULL, location text NOT NULL DEFAULT '')`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.employees (id uuid PRIMARY KEY, first_name text NOT NULL DEFAULT '', last_name text NOT NULL DEFAULT '', display_name text, full_name text, email text, role text, department text, avatar_url text, branch_id uuid, status text NOT NULL DEFAULT 'active', deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.app_roles (id bigserial PRIMARY KEY, branch_id uuid, is_admin boolean NOT NULL DEFAULT false, allowed_modules text[] NOT NULL DEFAULT '{}')`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_role_assignments (id bigserial PRIMARY KEY, user_id uuid, email text NOT NULL, role_id bigint REFERENCES public.app_roles(id), deleted_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_sessions (id uuid PRIMARY KEY, user_id uuid NOT NULL, refresh_token_hash varchar(128) NOT NULL, user_agent text, ip text, expires_at timestamptz NOT NULL, revoked_at timestamptz, rotated_at timestamptz, created_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.shifts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, branch_id uuid REFERENCES public.branches(id), department text, start_time time NOT NULL, end_time time NOT NULL, shift_date date NOT NULL, capacity integer DEFAULT 1, color text, notes text, deleted_at timestamptz, deleted_by text, break_end time, break_start time, early_leave_grace_minutes integer DEFAULT 15, late_grace_minutes integer DEFAULT 15, required_hours numeric(4,1) DEFAULT 8, working_days integer[] DEFAULT '{1,2,3,4,5,6}', code text, time_table jsonb DEFAULT '[]', tolerance_rules jsonb DEFAULT '{}', must_mark_check_in boolean DEFAULT true, must_mark_check_out boolean DEFAULT true, is_overnight boolean DEFAULT false)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.shift_assignments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), shift_id uuid NOT NULL REFERENCES public.shifts(id), employee_id uuid NOT NULL REFERENCES public.employees(id), status text NOT NULL DEFAULT 'scheduled', deleted_at timestamptz, deleted_by text)`);

await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name) VALUES ('${BRANCH}', 'Main'), ('${OTHER_BRANCH}', 'Other')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, email, branch_id) VALUES ('${HQ_ADMIN}', 'Hana', 'admin@test.local', null), ('${SCHEDULER}', 'Sora', 'scheduler@test.local', '${BRANCH}'), ('${STAFF}', 'Sam', 'staff@test.local', '${BRANCH}'), ('${OTHER_STAFF}', 'Oli', 'other@test.local', '${OTHER_BRANCH}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, branch_id, is_admin, allowed_modules) VALUES (1, null, true, '{}'), (2, '${BRANCH}', false, '{shifts}'), (3, null, false, '{dashboard}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${HQ_ADMIN}', 'admin@test.local', 1), ('${SCHEDULER}', 'scheduler@test.local', 2), ('${STAFF}', 'staff@test.local', 3)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${SID.admin}', '${HQ_ADMIN}', 'a', now() + interval '1 hour'), ('${SID.scheduler}', '${SCHEDULER}', 's', now() + interval '1 hour'), ('${SID.staff}', '${STAFF}', 't', now() + interval '1 hour')`);

const app = express();
app.use(express.json());
app.use('/reference/managed-shifts', shiftRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}/reference/managed-shifts`;
const tokens = {
  admin: await tokenService.signAccessToken({ id: HQ_ADMIN, email: 'admin@test.local' }, SID.admin),
  scheduler: await tokenService.signAccessToken({ id: SCHEDULER, email: 'scheduler@test.local' }, SID.scheduler),
  staff: await tokenService.signAccessToken({ id: STAFF, email: 'staff@test.local' }, SID.staff),
};
type Row = { id: string; start_time: string; shift_date: string; branch_id: string | null; required_hours: number | null };
interface SmokeBody { data?: Row & { shifts?: Row[]; assignments?: Array<{ employee_id: string }>; count?: number } & Row[] }
async function call(method: string, path: string, token: string, body?: object) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() as SmokeBody };
}
const shift = (extra: object = {}) => ({ name: 'Morning', branch_id: BRANCH, department: null, start_time: '09:00', end_time: '17:00', shift_date: '2026-11-02', capacity: 2, color: '#253C7D', notes: null, ...extra });

const staffList = await call('GET', `/?branchId=${BRANCH}`, tokens.staff);
check('user without shifts module cannot list shifts', staffList.status === 403, staffList.body);
const staffCreate = await call('POST', '/', tokens.staff, shift());
check('user without shifts module cannot create shifts', staffCreate.status === 403, staffCreate.body);

const created = await call('POST', '/', tokens.scheduler, shift());
const shiftId = created.body.data?.id || '';
check('branch scheduler creates a shift in own branch', created.status === 201 && Boolean(shiftId), created.body);
check('times and dates use the Supabase wire format', created.body.data?.start_time === '09:00:00' && created.body.data?.shift_date === '2026-11-02', created.body);
const crossCreate = await call('POST', '/', tokens.scheduler, shift({ branch_id: OTHER_BRANCH }));
check('branch scheduler cannot create a shift in another branch', crossCreate.status === 403, crossCreate.body);
const masterByScheduler = await call('POST', '/', tokens.scheduler, shift({ branch_id: null }));
check('branch scheduler cannot create company-wide shifts', masterByScheduler.status === 403, masterByScheduler.body);
const extraColumn = await call('POST', '/', tokens.scheduler, { ...shift(), deleted_by: 'x', id: crypto.randomUUID() });
check('unknown columns are rejected (no mass assignment)', extraColumn.status === 400, extraColumn.body);
const badTime = await call('POST', '/', tokens.scheduler, shift({ start_time: '25:00' }));
check('invalid time rejected', badTime.status === 400, badTime.body);

const otherShift = await call('POST', '/', tokens.admin, shift({ branch_id: OTHER_BRANCH }));
const otherId = otherShift.body.data?.id || '';
check('global admin creates shifts in any branch', otherShift.status === 201, otherShift.body);
const crossList = await call('GET', `/?branchId=${OTHER_BRANCH}`, tokens.scheduler);
check('branch scheduler cannot list another branch', crossList.status === 403, crossList.body);
const crossEdit = await call('PATCH', `/${otherId}`, tokens.scheduler, shift());
check('branch scheduler cannot edit another branch shift', crossEdit.status === 403, crossEdit.body);
const moveAway = await call('PATCH', `/${shiftId}`, tokens.scheduler, shift({ branch_id: OTHER_BRANCH }));
check('branch scheduler cannot move a shift to another branch', moveAway.status === 403, moveAway.body);
const edit = await call('PATCH', `/${shiftId}`, tokens.scheduler, shift({ name: 'Early', start_time: '08:00' }));
check('branch scheduler edits own branch shift', edit.status === 200 && edit.body.data?.start_time === '08:00:00', edit.body);

const crossAssign = await call('POST', `/${shiftId}/assignments`, tokens.scheduler, { employeeIds: [OTHER_STAFF] });
check('cannot assign an employee from another branch', crossAssign.status === 403, crossAssign.body);
const assign = await call('POST', `/${shiftId}/assignments`, tokens.scheduler, { employeeIds: [STAFF, SCHEDULER] });
check('assigns own-branch employees up to capacity', assign.status === 200 && assign.body.data?.count === 2, assign.body);
const reassign = await call('POST', `/${shiftId}/assignments`, tokens.scheduler, { employeeIds: [STAFF] });
check('re-assigning an existing employee adds nothing', reassign.status === 200 && reassign.body.data?.count === 0, reassign.body);
const list = await call('GET', `/?branchId=${BRANCH}`, tokens.scheduler);
check('list returns branch shifts with assignments', list.status === 200 && list.body.data?.shifts?.length === 1 && list.body.data?.assignments?.length === 2, list.body);

const copy = await call('POST', '/copy-week', tokens.scheduler, { shifts: [{ ...shift({ name: 'Early', start_time: '08:00' }), sourceId: shiftId }], assignments: [{ shift_id: shiftId, employee_id: STAFF }] });
check('copy-week creates next week copies with staff', copy.status === 200 && copy.body.data?.[0]?.shift_date === '2026-11-09', copy.body);
const crossCopy = await call('POST', '/copy-week', tokens.scheduler, { shifts: [{ ...shift({ branch_id: OTHER_BRANCH }), sourceId: otherId }], assignments: [] });
check('copy-week rejects another branch source', crossCopy.status === 403, crossCopy.body);

const master = await call('POST', '/', tokens.admin, { name: 'Standard', start_time: '08:00:00', end_time: '17:00:00', shift_date: '2026-10-30', color: '#2563EB', required_hours: 8, late_grace_minutes: 15, early_leave_grace_minutes: 0, notes: JSON.stringify({ code: 'STD' }) });
check('global admin creates a master shift', master.status === 201 && master.body.data?.branch_id === null && master.body.data?.required_hours === 8, master.body);
const masterList = await call('GET', '/?scope=master', tokens.admin);
check('master scope lists only company-wide shifts', masterList.status === 200 && masterList.body.data?.shifts?.length === 1, masterList.body);
const masterDelete = await call('DELETE', `/${master.body.data?.id}`, tokens.scheduler);
check('branch scheduler cannot delete a master shift', masterDelete.status === 403, masterDelete.body);

const assignmentRows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(`SELECT id FROM public.shift_assignments WHERE shift_id = '${shiftId}' AND employee_id = '${STAFF}'`);
const unassign = await call('DELETE', `/assignments/${assignmentRows[0]?.id}`, tokens.scheduler);
check('scheduler removes an assignment', unassign.status === 200, unassign.body);
const crossBulk = await call('POST', '/bulk-delete', tokens.scheduler, { ids: [shiftId, otherId] });
check('bulk delete fails entirely if any shift is out of scope', crossBulk.status === 403, crossBulk.body);
const stillThere = await prisma.$queryRawUnsafe<Array<{ count: bigint }>>(`SELECT count(*) AS count FROM public.shifts WHERE id = '${shiftId}' AND deleted_at IS NULL`);
check('rejected bulk delete removed nothing', Number(stillThere[0].count) === 1, stillThere);
const bulk = await call('POST', '/bulk-delete', tokens.scheduler, { ids: [shiftId] });
check('bulk delete within own branch succeeds', bulk.status === 200 && bulk.body.data?.count === 1, bulk.body);
const gone = await call('DELETE', `/${shiftId}`, tokens.scheduler);
check('deleted shift returns 404', gone.status === 404, gone.body);

await prisma.$disconnect();
server.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
