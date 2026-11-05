/**
 * Temporary HTTP smoke test for /recycle-bin: per-table scope, restore cascades, permanent delete rights.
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
const { recycleBinRoutes } = await import('../routes/system/recycle-bin.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');

const ADMIN = '11111111-1111-4111-8111-111111111111';
const BADMIN = '22222222-2222-4222-8222-222222222222';
const HR = '33333333-3333-4333-8333-333333333333';
const STAFF = '44444444-4444-4444-8444-444444444444';
const GONE = '44444444-4444-4444-8444-444444444445';
const OLD = '44444444-4444-4444-8444-444444444446';
const FAR = '44444444-4444-4444-8444-444444444447';
const BRANCH = '66666666-6666-4666-8666-666666666666';
const OTHER = '77777777-7777-4777-8777-777777777777';
const CLOSED = '78787878-7878-4878-8878-787878787878';
const USERS = [ADMIN, BADMIN, HR, STAFF];
const EMAILS = ['admin@test.local', 'badmin@test.local', 'hr@test.local', 'staff@test.local'];
const ROLE_IDS = [941, 942, 943, 944];
const PEOPLE = [...USERS, GONE, OLD, FAR];
const sid = (i: number) => `55555555-5555-4555-8555-55555555557${i}`;
const DOC_MINE = 'd0000000-0000-4000-8000-000000000001';
const DOC_OTHER = 'd0000000-0000-4000-8000-000000000002';
const DOC_LIVE = 'd0000000-0000-4000-8000-000000000003';

let failures = 0;
function check(name: string, cond: unknown, extra?: unknown) {
  if (cond) console.log(`ok   - ${name}`);
  else { failures++; console.log(`FAIL - ${name}`, extra ?? ''); }
}

if (await prisma.employees.count() !== 0) {
  await prisma.$disconnect();
  throw new Error('Smoke test requires a scratch database with an empty employees table');
}
const ago = (minutes: number) => `now() - interval '${minutes} minutes'`;
await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name, location) VALUES ('${BRANCH}', 'Main', ''), ('${OTHER}', 'Other', '')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name, location, status, deleted_at, deleted_by) VALUES ('${CLOSED}', 'Closed', '', 'inactive', ${ago(10)}, 'admin@test.local')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, branch_id, employee_code, deleted_at, status) VALUES
  ('${ADMIN}', 'Ada', 'Admin', '${EMAILS[0]}', null, 'R1', null, 'active'), ('${BADMIN}', 'Bo', 'Badmin', '${EMAILS[1]}', '${BRANCH}', 'R2', null, 'active'),
  ('${HR}', 'Hana', 'HR', '${EMAILS[2]}', '${BRANCH}', 'R3', null, 'active'), ('${STAFF}', 'Sam', 'Staff', '${EMAILS[3]}', '${BRANCH}', 'R4', null, 'active'),
  ('${GONE}', 'Gil', 'Gone', 'gone@test.local', '${BRANCH}', 'R5', ${ago(5)}, 'inactive'),
  ('${OLD}', 'Ola', 'Old', 'old@test.local', '${CLOSED}', 'R6', ${ago(10)}, 'inactive'),
  ('${FAR}', 'Fay', 'Far', 'far@test.local', '${CLOSED}', 'R7', ${ago(600)}, 'terminated')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, name, branch_id, allowed_modules, is_admin) VALUES
  (941, 'Super Admin', null, '{}', true), (942, 'Branch Admin', '${BRANCH}', '{documents,employees}', true),
  (943, 'Branch HR', '${BRANCH}', '{documents,employees}', false), (944, 'Staff', '${BRANCH}', '{dashboard}', false)`);
for (let i = 0; i < 4; i++) {
  await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${USERS[i]}', '${EMAILS[i]}', ${ROLE_IDS[i]})`);
  await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${sid(i)}', '${USERS[i]}', 'r${i}', now() + interval '1 hour')`);
}
// Assignments deleted with their employees; FAR's was removed long before the branch.
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (email, role_id, deleted_at) VALUES ('gone@test.local', 944, ${ago(5)}), ('old@test.local', 944, ${ago(10)}), ('far@test.local', 944, ${ago(600)})`);
await prisma.$executeRawUnsafe(`INSERT INTO public.documents (id, title, category, branch_id, deleted_at, deleted_by) VALUES
  ('${DOC_MINE}', 'Main doc', 'policy', '${BRANCH}', now(), 'hr@test.local'), ('${DOC_OTHER}', 'Other doc', 'policy', '${OTHER}', now(), 'x'),
  ('${DOC_LIVE}', 'Live doc', 'policy', '${BRANCH}', null, null)`);

const app = express();
app.use(express.json());
app.use('/recycle-bin', recycleBinRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}`;
const [admin, badmin, hr, staff] = await Promise.all(USERS.map((id, i) => tokenService.signAccessToken({ id, email: EMAILS[i] }, sid(i))));
async function call(method: string, path: string, token: string) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}` } });
  return { status: res.status, body: await res.json().catch(() => ({})) as { data?: any } };
}
const ids = (rows: any[] | undefined) => (rows || []).map((r) => r.id);

try {
  const all = await call('GET', '/recycle-bin', admin);
  check('global admin lists every table without errors', all.status === 200 && Object.keys(all.body.data || {}).length === 27, { status: all.status, keys: Object.keys(all.body.data || {}).length, body: all.status !== 200 ? all.body : undefined });
  check('only soft-deleted rows are listed', ids(all.body.data?.documents).includes(DOC_MINE) && !ids(all.body.data?.documents).includes(DOC_LIVE));
  const filtered = await call('GET', `/recycle-bin?branchId=${BRANCH}`, admin);
  check('global admin can filter by branch', ids(filtered.body.data?.documents).join() === DOC_MINE, filtered.body.data?.documents);

  const hrList = await call('GET', `/recycle-bin?branchId=${OTHER}`, hr);
  check('branch HR sees only own-branch rows of own modules', ids(hrList.body.data?.documents).join() === DOC_MINE && ids(hrList.body.data?.employees).join() === GONE, hrList.body.data);
  check('branch HR gets no tables outside their modules', !('leave_requests' in (hrList.body.data || {})) && !('user_role_assignments' in (hrList.body.data || {})) && !('branches' in (hrList.body.data || {})));
  const staffList = await call('GET', '/recycle-bin', staff);
  check('staff without modules see nothing', staffList.status === 200 && Object.keys(staffList.body.data || {}).length === 0, staffList.body);

  check('staff cannot restore', (await call('POST', `/recycle-bin/documents/${DOC_MINE}/restore`, staff)).status === 403);
  check('branch HR cannot restore another branch', (await call('POST', `/recycle-bin/documents/${DOC_OTHER}/restore`, hr)).status === 404);
  check('a live row cannot be "restored"', (await call('POST', `/recycle-bin/documents/${DOC_LIVE}/restore`, hr)).status === 404);
  check('unknown table is rejected', (await call('POST', `/recycle-bin/pg_users/${DOC_MINE}/restore`, admin)).status === 404);
  check('bad id is rejected', (await call('POST', '/recycle-bin/documents/1;drop/restore', admin)).status === 400);

  check('branch HR cannot delete forever', (await call('DELETE', `/recycle-bin/documents/${DOC_MINE}`, hr)).status === 403);
  check('branch admin cannot delete another branch', (await call('DELETE', `/recycle-bin/documents/${DOC_OTHER}`, badmin)).status === 404);
  const purge = await call('DELETE', `/recycle-bin/documents/${DOC_MINE}`, badmin);
  check('branch admin deletes forever in own branch', purge.status === 200 && !(await prisma.documents.findUnique({ where: { id: DOC_MINE } })), purge.body);
  check('a live row cannot be deleted forever', (await call('DELETE', `/recycle-bin/documents/${DOC_LIVE}`, admin)).status === 404 && Boolean(await prisma.documents.findUnique({ where: { id: DOC_LIVE } })));

  const restore = await call('POST', `/recycle-bin/employees/${GONE}/restore`, hr);
  const gone = await prisma.employees.findUnique({ where: { id: GONE } });
  const goneRole = await prisma.user_role_assignments.findFirst({ where: { email: 'gone@test.local' } });
  check('restoring an employee restores their account', restore.status === 200 && gone?.deleted_at === null && goneRole?.deleted_at === null, restore.body);

  check('branch admin cannot restore a branch', (await call('POST', `/recycle-bin/branches/${CLOSED}/restore`, badmin)).status === 403);
  const branchRestore = await call('POST', `/recycle-bin/branches/${CLOSED}/restore`, admin);
  const old = await prisma.employees.findUnique({ where: { id: OLD } });
  const far = await prisma.employees.findUnique({ where: { id: FAR } });
  const farRole = await prisma.user_role_assignments.findFirst({ where: { email: 'far@test.local' } });
  check('branch restore brings back people removed with it', branchRestore.status === 200 && old?.deleted_at === null && old?.status === 'active', branchRestore.body);
  check('branch restore leaves people removed earlier deleted', far?.deleted_at !== null && far?.status === 'terminated' && farRole?.deleted_at !== null);

  const audits = await prisma.audit_logs.count({ where: { module: 'recycle-bin', actor_name: { in: EMAILS } } });
  check('restores and permanent deletes are audited', audits === 3, audits);
} finally {
  server.close();
  await prisma.audit_logs.deleteMany({ where: { actor_name: { in: EMAILS } } });
  await prisma.documents.deleteMany({ where: { id: { in: [DOC_MINE, DOC_OTHER, DOC_LIVE] } } });
  await prisma.user_sessions.deleteMany({ where: { user_id: { in: USERS } } });
  await prisma.user_role_assignments.deleteMany({ where: { role_id: { in: ROLE_IDS } } });
  await prisma.app_roles.deleteMany({ where: { id: { in: ROLE_IDS } } });
  await prisma.employees.deleteMany({ where: { id: { in: PEOPLE } } });
  await prisma.branches.deleteMany({ where: { id: { in: [BRANCH, OTHER, CLOSED] } } });
  await prisma.$disconnect();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
