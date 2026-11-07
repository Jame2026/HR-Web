/**
 * Temporary HTTP smoke test for overtime create, decision and delete endpoints.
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

const MANAGER = '11111111-1111-4111-8111-111111111111';
const STAFF = '22222222-2222-4222-8222-222222222222';
const OTHER_STAFF = '33333333-3333-4333-8333-333333333333';
const PEER = '44444444-4444-4444-8444-444444444444';
const BRANCH = '66666666-6666-4666-8666-666666666666';
const OTHER_BRANCH = '77777777-7777-4777-8777-777777777777';
const SID = { manager: '55555555-5555-4555-8555-555555555551', staff: '55555555-5555-4555-8555-555555555552', peer: '55555555-5555-4555-8555-555555555553' };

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
await prisma.$executeRawUnsafe(`CREATE TABLE public.branches (id uuid PRIMARY KEY, name text NOT NULL)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.employees (id uuid PRIMARY KEY, first_name text, last_name text, display_name text, full_name text, email text, role text, department text, avatar_url text, branch_id uuid, reports_to uuid, line_manager text, status text NOT NULL DEFAULT 'active', deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.app_roles (id bigserial PRIMARY KEY, branch_id uuid, is_admin boolean NOT NULL DEFAULT false, allowed_modules text[] NOT NULL DEFAULT '{}', attendance_view_own_branch boolean NOT NULL DEFAULT false, attendance_view_all_employees boolean NOT NULL DEFAULT false)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_role_assignments (id bigserial PRIMARY KEY, user_id uuid, email text NOT NULL, role_id bigint REFERENCES public.app_roles(id), deleted_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_sessions (id uuid PRIMARY KEY, user_id uuid NOT NULL, refresh_token_hash varchar(128) NOT NULL, user_agent text, ip text, expires_at timestamptz NOT NULL, revoked_at timestamptz, rotated_at timestamptz, created_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.overtime_records (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), employee_id uuid NOT NULL REFERENCES public.employees(id), branch_id uuid, overtime_type text NOT NULL DEFAULT 'Normal', from_date date NOT NULL, to_date date NOT NULL, time_in time NOT NULL, time_out time NOT NULL, break_minutes integer NOT NULL DEFAULT 0, overtime_hours numeric(5,2) NOT NULL DEFAULT 0, reason text NOT NULL DEFAULT '', remark text, attachment_url text, attachment_name text, status text NOT NULL DEFAULT 'pending', approved_by uuid REFERENCES public.employees(id), approved_at timestamptz, rejection_reason text, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.audit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), module text NOT NULL, action text NOT NULL, entity_type text, entity_id uuid, actor_name text, actor_role text, description text, metadata jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), branch_id uuid)`);

await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name) VALUES ('${BRANCH}', 'Main'), ('${OTHER_BRANCH}', 'Other')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, branch_id) VALUES
  ('${MANAGER}', 'Mia', 'Manager', 'manager@test.local', '${BRANCH}'),
  ('${STAFF}', 'Sam', 'Staff', 'staff@test.local', '${BRANCH}'),
  ('${OTHER_STAFF}', 'Oli', 'Other', 'other@test.local', '${OTHER_BRANCH}'),
  ('${PEER}', 'Pat', 'Peer', 'peer@test.local', '${BRANCH}')`);
// Manager: attendance module bound to BRANCH. Staff and peer: no attendance module.
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, branch_id, allowed_modules) VALUES (1, '${BRANCH}', '{attendance}'), (2, null, '{dashboard}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${MANAGER}', 'manager@test.local', 1), ('${STAFF}', 'staff@test.local', 2), ('${PEER}', 'peer@test.local', 2)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${SID.manager}', '${MANAGER}', 'm', now() + interval '1 hour'), ('${SID.staff}', '${STAFF}', 's', now() + interval '1 hour'), ('${SID.peer}', '${PEER}', 'p', now() + interval '1 hour')`);

const app = express();
app.use(express.json());
app.use('/attendance', attendanceRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}/attendance`;

const tokens = {
  manager: await tokenService.signAccessToken({ id: MANAGER, email: 'manager@test.local' }, SID.manager),
  staff: await tokenService.signAccessToken({ id: STAFF, email: 'staff@test.local' }, SID.staff),
  peer: await tokenService.signAccessToken({ id: PEER, email: 'peer@test.local' }, SID.peer),
};
interface SmokeBody { data?: { id?: string; overtime_hours?: number; status?: string } & Array<{ id: string; overtime_hours: number }> }
async function call(method: string, path: string, token: string, body?: object) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() as SmokeBody };
}
const form = (employee_id: string, extra: object = {}) => ({
  employee_id, overtime_type: 'Normal Overtime (1.5x)', from_date: '2026-10-30', to_date: '2026-10-30',
  time_in: '18:00', time_out: '21:30', break_minutes: 30, reason: 'Month-end close', remark: null, ...extra,
});

const ownPending = await call('POST', '/overtime', tokens.staff, form(STAFF));
const staffOt = ownPending.body.data?.id || '';
check('staff can request own overtime as pending', ownPending.status === 201 && Boolean(staffOt), ownPending.body);
check('server computes overtime hours', ownPending.body.data?.overtime_hours === 3, ownPending.body);
const ownApproved = await call('POST', '/overtime', tokens.staff, form(STAFF, { status: 'approved' }));
check('staff cannot create own overtime as approved', ownApproved.status === 403, ownApproved.body);
const forPeer = await call('POST', '/overtime', tokens.staff, form(PEER));
check('staff cannot log overtime for a colleague', forPeer.status === 403, forPeer.body);
const crossBranch = await call('POST', '/overtime', tokens.manager, form(OTHER_STAFF));
check('branch manager cannot log overtime for another branch', crossBranch.status === 403, crossBranch.body);
const managerLog = await call('POST', '/overtime', tokens.manager, form(PEER, { status: 'approved', approval_date: '2026-10-30' }));
check('branch manager can log approved overtime for own branch', managerLog.status === 201, managerLog.body);
const selfApproved = await call('POST', '/overtime', tokens.manager, form(MANAGER, { status: 'approved' }));
check('manager cannot create own overtime pre-approved', selfApproved.status === 403, selfApproved.body);
const zero = await call('POST', '/overtime', tokens.staff, form(STAFF, { time_in: '18:00', time_out: '18:30', break_minutes: 30 }));
check('zero-hour overtime rejected', zero.status === 400, zero.body);
const badUrl = await call('POST', '/overtime', tokens.staff, form(STAFF, { attachment_url: 'javascript:alert(1)' }));
check('unsafe attachment URL rejected', badUrl.status === 400, badUrl.body);
const unknownApprover = await call('POST', '/overtime', tokens.manager, form(PEER, { status: 'approved', approver_employee_id: '99999999-9999-4999-8999-999999999999' }));
check('unknown approver rejected with 400', unknownApprover.status === 400, unknownApprover.body);

const staffDecides = await call('PATCH', `/overtime/${staffOt}/status`, tokens.peer, { status: 'approved' });
check('employee without attendance access cannot approve', staffDecides.status === 403, staffDecides.body);
const approve = await call('PATCH', `/overtime/${staffOt}/status`, tokens.manager, { status: 'approved' });
check('branch manager approves pending overtime', approve.status === 200 && approve.body.data?.status === 'approved', approve.body);
const approver = await prisma.$queryRawUnsafe<Array<{ approved_by: string }>>(`SELECT approved_by FROM public.overtime_records WHERE id = '${staffOt}'`);
check('approver is the signed-in manager', approver[0]?.approved_by === MANAGER, approver);
const again = await call('PATCH', `/overtime/${staffOt}/status`, tokens.manager, { status: 'rejected' });
check('decided overtime cannot be decided again', again.status === 409, again.body);

const managerOwn = await call('POST', '/overtime', tokens.manager, form(MANAGER));
const selfDecide = await call('PATCH', `/overtime/${managerOwn.body.data?.id}/status`, tokens.manager, { status: 'approved' });
check('manager cannot approve own overtime', selfDecide.status === 403, selfDecide.body);

const second = await call('POST', '/overtime', tokens.staff, form(STAFF, { from_date: '2026-10-31', to_date: '2026-10-31' }));
const deletePeer = await call('DELETE', `/overtime/${second.body.data?.id}`, tokens.peer);
check('colleague cannot delete someone else’s overtime', deletePeer.status === 403, deletePeer.body);
const deleteOwn = await call('DELETE', `/overtime/${second.body.data?.id}`, tokens.staff);
check('staff can delete own pending overtime', deleteOwn.status === 200, deleteOwn.body);
const deleteApproved = await call('DELETE', `/overtime/${staffOt}`, tokens.staff);
check('staff cannot delete own approved overtime', deleteApproved.status === 403, deleteApproved.body);
const missing = await call('DELETE', `/overtime/${second.body.data?.id}`, tokens.manager);
check('deleted overtime returns 404', missing.status === 404, missing.body);

const list = await call('GET', '/overtime', tokens.staff);
check('staff list shows only own remaining overtime', list.status === 200 && list.body.data?.length === 1 && list.body.data[0].id === staffOt, list.body);
const audits = await prisma.$queryRawUnsafe<Array<{ count: bigint }>>(`SELECT count(*) AS count FROM public.audit_logs WHERE entity_type = 'overtime'`);
check('server wrote audit entries', Number(audits[0].count) >= 6, audits);

await prisma.$disconnect();
server.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
