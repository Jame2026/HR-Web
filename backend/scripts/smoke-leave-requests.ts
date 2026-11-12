/**
 * Temporary HTTP smoke test for leave create, cancel, delete and bulk endpoints.
 * Requires SMOKE_DATABASE_URL / SMOKE_DIRECT_URL pointing at a scratch DB and SMOKE_ALLOW_SCHEMA_CHANGES=1.
 */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') {
  throw new Error('Set SMOKE_DATABASE_URL to an isolated scratch database and SMOKE_ALLOW_SCHEMA_CHANGES=1');
}
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DIRECT_URL || process.env.SMOKE_DATABASE_URL;

const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { leaveRequestRoutes } = await import('../modules/leave/routes/leave-request.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { authenticate } = await import('../shared/middleware/auth.middleware.js');
const { tokenService } = await import('../modules/auth/services/token.service.js');

const MANAGER = '11111111-1111-4111-8111-111111111111';
const STAFF = '22222222-2222-4222-8222-222222222222';
const OTHER_STAFF = '33333333-3333-4333-8333-333333333333';
const PEER = '44444444-4444-4444-8444-444444444444';
const BRANCH = '66666666-6666-4666-8666-666666666666';
const OTHER_BRANCH = '77777777-7777-4777-8777-777777777777';
const ADMIN = '88888888-8888-4888-8888-888888888888';
const ADMIN_SID = '55555555-5555-4555-8555-555555555554';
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

await prisma.$executeRawUnsafe(`CREATE TABLE public.leave_requests (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), employee_id uuid NOT NULL REFERENCES public.employees(id), leave_type text NOT NULL, start_date date NOT NULL, end_date date NOT NULL, days integer NOT NULL, status text NOT NULL DEFAULT 'pending', reason text, created_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz, deleted_by text)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, branch_id) VALUES ('${ADMIN}', 'Ada', 'Admin', 'admin@test.local', null)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, branch_id, is_admin, allowed_modules) VALUES (3, null, true, '{}')`);
await prisma.$executeRawUnsafe(`UPDATE public.app_roles SET allowed_modules = '{leave}' WHERE id = 1`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${ADMIN}', 'admin@test.local', 3)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${ADMIN_SID}', '${ADMIN}', 'x', now() + interval '1 hour')`);

const app = express();
app.use(express.json());
app.use('/leaves', authenticate, leaveRequestRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}/leaves`;
const tokens = {
  manager: await tokenService.signAccessToken({ id: MANAGER, email: 'manager@test.local' }, SID.manager),
  staff: await tokenService.signAccessToken({ id: STAFF, email: 'staff@test.local' }, SID.staff),
  peer: await tokenService.signAccessToken({ id: PEER, email: 'peer@test.local' }, SID.peer),
  admin: await tokenService.signAccessToken({ id: ADMIN, email: 'admin@test.local' }, ADMIN_SID),
};
interface SmokeBody { data?: any }
async function call(method: string, path: string, token: string, body?: object) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() as SmokeBody };
}
const leave = (employee_id: string, extra: object = {}) => ({ employee_id, leave_type: 'annual', start_date: '2026-11-10', end_date: '2026-11-11', days: 2, reason: 'Family', ...extra });
const status = async (id: string) => (await prisma.$queryRawUnsafe<Array<{ status: string; deleted_at: Date | null; reason: string }>>(`SELECT status, deleted_at, reason FROM public.leave_requests WHERE id = '${id}'`))[0];

const own = await call('POST', '/', tokens.staff, leave(STAFF));
check('staff submits own pending leave', own.status === 201 && own.body.data?.status === 'pending', own.body);
const ownApproved = await call('POST', '/', tokens.staff, leave(STAFF, { status: 'approved' }));
check('staff cannot create own approved leave', ownApproved.status === 403, ownApproved.body);
const forPeer = await call('POST', '/', tokens.staff, leave(PEER));
check('staff cannot submit leave for a colleague', forPeer.status === 403, forPeer.body);
const managerFor = await call('POST', '/', tokens.manager, leave(PEER));
check('leave module manager submits for own-branch employee', managerFor.status === 201, managerFor.body);
const managerCross = await call('POST', '/', tokens.manager, leave(OTHER_STAFF));
check('leave module manager cannot submit for another branch', managerCross.status === 403, managerCross.body);
const managerDirect = await call('POST', '/', tokens.manager, leave(PEER, { status: 'approved' }));
check('branch manager cannot create approved leave directly', managerDirect.status === 403, managerDirect.body);
const adminDirect = await call('POST', '/', tokens.admin, leave(OTHER_STAFF, { status: 'approved', days: 0.5 }));
check('global admin creates approved leave; half day stored as 1', adminDirect.status === 201 && adminDirect.body.data?.status === 'approved' && adminDirect.body.data?.days === 1, adminDirect.body);
const reversed = await call('POST', '/', tokens.staff, leave(STAFF, { start_date: '2026-11-12', end_date: '2026-11-10' }));
check('reversed date range rejected', reversed.status === 400, reversed.body);

const ownId = own.body.data?.id;
const peerCancel = await call('POST', `/${ownId}/cancel`, tokens.peer, { reason: 'x' });
check('colleague cannot cancel someone else\u2019s leave', peerCancel.status === 403, peerCancel.body);
const cancel = await call('POST', `/${ownId}/cancel`, tokens.staff, { reason: 'Plans changed' });
check('staff cancels own leave; note appended', cancel.status === 200 && (await status(ownId)).reason.includes('[Cancelled by employee: Plans changed]'), cancel.body);
const cancelAgain = await call('POST', `/${ownId}/cancel`, tokens.staff, { reason: '' });
check('cancelled leave cannot be cancelled again', cancelAgain.status === 409, cancelAgain.body);

const second = await call('POST', '/', tokens.staff, leave(STAFF, { start_date: '2026-12-01', end_date: '2026-12-01', days: 1 }));
const third = await call('POST', '/', tokens.staff, leave(STAFF, { start_date: '2026-12-05', end_date: '2026-12-05', days: 1 }));
const managerBulkApprove = await call('POST', '/bulk-approve', tokens.manager, { ids: [second.body.data?.id] });
check('branch manager cannot bulk approve (bypasses policy)', managerBulkApprove.status === 403, managerBulkApprove.body);
const staffBulkApprove = await call('POST', '/bulk-approve', tokens.staff, { ids: [second.body.data?.id] });
check('staff cannot bulk approve own leave', staffBulkApprove.status === 403, staffBulkApprove.body);
const mixedApprove = await call('POST', '/bulk-approve', tokens.admin, { ids: [second.body.data?.id, ownId] });
check('bulk approve refuses non-pending requests and changes nothing', mixedApprove.status === 409 && (await status(second.body.data?.id)).status === 'pending', mixedApprove.body);
const adminApprove = await call('POST', '/bulk-approve', tokens.admin, { ids: [second.body.data?.id] });
check('global admin bulk approves pending leave', adminApprove.status === 200 && (await status(second.body.data?.id)).status === 'approved', adminApprove.body);

const deleteApprovedOwn = await call('DELETE', `/${second.body.data?.id}`, tokens.staff);
check('staff cannot delete own approved leave', deleteApprovedOwn.status === 403, deleteApprovedOwn.body);
const managerDeleteApproved = await call('DELETE', `/${second.body.data?.id}`, tokens.manager);
check('branch manager cannot delete approved leave', managerDeleteApproved.status === 403, managerDeleteApproved.body);
const peerDelete = await call('DELETE', `/${third.body.data?.id}`, tokens.peer);
check('colleague cannot delete someone else\u2019s leave', peerDelete.status === 403, peerDelete.body);
const ownDelete = await call('DELETE', `/${third.body.data?.id}`, tokens.staff);
check('staff deletes own pending leave', ownDelete.status === 200 && (await status(third.body.data?.id)).deleted_at !== null, ownDelete.body);
const crossBulkDelete = await call('POST', '/bulk-delete', tokens.manager, { ids: [managerFor.body.data?.id, adminDirect.body.data?.id] });
check('bulk delete is all-or-nothing on scope', crossBulkDelete.status === 403 && (await status(managerFor.body.data?.id)).deleted_at === null, crossBulkDelete.body);
const bulkDelete = await call('POST', '/bulk-delete', tokens.manager, { ids: [managerFor.body.data?.id] });
check('branch manager bulk deletes own-branch pending leave', bulkDelete.status === 200 && bulkDelete.body.data?.count === 1, bulkDelete.body);
const adminDeleteApproved = await call('DELETE', `/${second.body.data?.id}`, tokens.admin);
check('global admin deletes approved leave', adminDeleteApproved.status === 200, adminDeleteApproved.body);
const missing = await call('DELETE', `/${second.body.data?.id}`, tokens.admin);
check('deleted leave returns 404', missing.status === 404, missing.body);
const audits = await prisma.$queryRawUnsafe<Array<{ count: bigint }>>(`SELECT count(*) AS count FROM public.audit_logs WHERE module = 'leave'`);
check('server wrote leave audit entries', Number(audits[0].count) >= 8, audits);

await prisma.$disconnect();
server.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
