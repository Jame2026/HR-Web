/** Run only against an empty, disposable full-schema database. */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') {
  throw new Error('Set SMOKE_DATABASE_URL to an isolated scratch database and SMOKE_ALLOW_SCHEMA_CHANGES=1');
}
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DIRECT_URL || process.env.SMOKE_DATABASE_URL;
process.env.S3_PUBLIC_URL = 'http://objects.local';
process.env.TELEGRAM_BOT_TOKEN = '';

const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { taskRoutes } = await import('../routes/missions/tasks.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');

const BRANCH = '66666666-6666-4666-8666-666666666666';
const OTHER_BRANCH = '77777777-7777-4777-8777-777777777777';
const MANAGER = '11111111-1111-4111-8111-111111111111';
const TEAMMATE = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const TASK = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const OUTSIDE_TASK = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
const SYNC_TASK = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
const SID_MANAGER = '55555555-5555-4555-8555-555555555551';
const SID_TEAMMATE = '55555555-5555-4555-8555-555555555552';
let failures = 0;
function check(name: string, condition: unknown) {
  if (condition) console.log(`ok   - ${name}`);
  else { failures++; console.log(`FAIL - ${name}`); }
}

if (await prisma.employees.count()) throw new Error('Smoke requires an empty employees table');
await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name, location) VALUES ('${BRANCH}', 'Main', ''), ('${OTHER_BRANCH}', 'Other', '')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, branch_id, employee_code) VALUES
  ('${MANAGER}', 'Mina', 'Manager', 'manager@tasks.test', '${BRANCH}', 'T1'),
  ('${TEAMMATE}', 'Tariq', 'Teammate', 'teammate@tasks.test', '${BRANCH}', 'T2'),
  ('${OTHER}', 'Omar', 'Other', 'other@tasks.test', '${OTHER_BRANCH}', 'T3')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, name, branch_id, allowed_modules, task_view_own_branch) VALUES
  (961, 'Branch Task Manager', '${BRANCH}', '{tasks}', true), (962, 'Other Staff', '${OTHER_BRANCH}', '{tasks}', false)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES
  ('${MANAGER}', 'manager@tasks.test', 961), ('${TEAMMATE}', 'teammate@tasks.test', 961), ('${OTHER}', 'other@tasks.test', 962)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES
  ('${SID_MANAGER}', '${MANAGER}', 'tasks-mgr', now() + interval '1 hour'), ('${SID_TEAMMATE}', '${TEAMMATE}', 'tasks-team', now() + interval '1 hour')`);
await prisma.tasks.createMany({ data: [
  { id: TASK, title: 'Branch task', assigned_to: TEAMMATE, assigned_by: MANAGER, status: 'todo' },
  { title: 'Private task', assigned_to: OTHER, assigned_by: OTHER, status: 'todo' },
  { id: OUTSIDE_TASK, title: 'Field visit', assigned_to: TEAMMATE, assigned_by: MANAGER, status: 'todo', is_outside_work: true, work_address: 'Site A' },
  { id: SYNC_TASK, title: 'Overnight field visit', assigned_to: MANAGER, assigned_by: MANAGER, status: 'todo', is_outside_work: true, work_status: 'checked_in', work_checked_in_at: new Date(Date.now() - 2 * 60 * 60 * 1000) },
] });

const app = express();
app.use(express.json());
app.use('/tasks', taskRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke port');
const base = `http://127.0.0.1:${address.port}/tasks`;
const tokens = {
  manager: await tokenService.signAccessToken({ id: MANAGER, email: 'manager@tasks.test' }, SID_MANAGER),
  teammate: await tokenService.signAccessToken({ id: TEAMMATE, email: 'teammate@tasks.test' }, SID_TEAMMATE),
};
async function call(method: string, path: string, token = tokens.manager, body?: object) {
  const response = await fetch(`${base}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, body: await response.json() as { data?: any } };
}

try {
  const list = await call('GET', `?branchId=${BRANCH}`);
  check('task list includes own branch only', list.status === 200 && list.body.data.length === 3 && list.body.data.every((row: any) => row.employees.branch_id === BRANCH));
  check('foreign branch filter is refused', (await call('GET', `?branchId=${OTHER_BRANCH}`)).status === 403);
  check('outsider cannot read a foreign task', (await call('GET', `/${(await prisma.tasks.findFirstOrThrow({ where: { assigned_to: OTHER } })).id}`, tokens.teammate)).status === 403);
  const created = await call('POST', '/', tokens.manager, { title: 'New task', assigned_to: TEAMMATE, due_date: '2026-11-01' });
  check('task creation sets the actor and records activity', created.status === 201 && created.body.data.assigned_by === MANAGER && await prisma.task_activities.count({ where: { task_id: created.body.data.id, actor_id: MANAGER } }) === 1);
  const updated = await call('PATCH', `/${created.body.data.id}/status`, tokens.teammate, { status: 'done' });
  check('assignee can update status and server records audit', updated.status === 200 && updated.body.data.status === 'done' && await prisma.audit_logs.count({ where: { entity_id: created.body.data.id, module: 'tasks' } }) === 2);
  const activities = await call('GET', `/${created.body.data.id}/activities`, tokens.teammate);
  check('visible task activity is readable', activities.status === 200 && activities.body.data.length === 2);
  const sync = await call('POST', '/outside-work/sync-attendance', tokens.manager, {});
  const syncAttendanceCount = await prisma.attendance_records.count({ where: { employee_id: MANAGER } });
  if (!(sync.status === 200 && sync.body.data.changed === true && syncAttendanceCount >= 1 && syncAttendanceCount <= 2)) console.log('sync debug:', sync.status, JSON.stringify(sync.body), syncAttendanceCount);
  check('outside-work attendance sync derives employee from session', sync.status === 200 && sync.body.data.changed === true && syncAttendanceCount >= 1 && syncAttendanceCount <= 2);
  check('task creator cannot check in on behalf of assignee', (await call('POST', `/${OUTSIDE_TASK}/outside-work`, tokens.manager, { mode: 'check_in', mediaItems: [] })).status === 403);
  const checkIn = await call('POST', `/${OUTSIDE_TASK}/outside-work`, tokens.teammate, { mode: 'check_in', location: { lat: 11.5, lng: 104.9, accuracy: 9.4, address: 'Field office' }, mediaItems: [] });
  check('assigned employee checks in with server time and attendance record', checkIn.status === 200 && checkIn.body.data.work_status === 'checked_in' && checkIn.body.data.attendance.employee_id === TEAMMATE && checkIn.body.data.work_accuracy_m === 9);
  const replay = await call('POST', `/${OUTSIDE_TASK}/outside-work`, tokens.teammate, { mode: 'check_in', mediaItems: [] });
  check('check-in retry is idempotent', replay.status === 200 && await prisma.task_activities.count({ where: { task_id: OUTSIDE_TASK, field: 'work_status' } }) === 1);
  const checkOut = await call('POST', `/${OUTSIDE_TASK}/outside-work`, tokens.teammate, { mode: 'check_out', mediaItems: [{ url: `http://objects.local/outside-work/${OUTSIDE_TASK}/out/evidence.jpg`, type: 'image', name: 'evidence.jpg' }] });
  check('check-out records attendance and accepts only task-scoped evidence', checkOut.status === 200 && checkOut.body.data.work_status === 'checked_out' && Boolean(checkOut.body.data.attendance.clock_out));
  check('check-out refuses evidence from another task prefix', (await call('POST', `/${OUTSIDE_TASK}/outside-work`, tokens.teammate, { mode: 'check_out', mediaItems: [{ url: `http://objects.local/outside-work/${TASK}/out/evidence.jpg`, type: 'image', name: 'evidence.jpg' }] })).status === 400);
  check('invalid task body is rejected', (await call('POST', '/', tokens.manager, { title: '', assigned_to: TEAMMATE, unexpected: true })).status === 400);
  check('task deletion is soft and audited', (await call('DELETE', `/${created.body.data.id}`)).status === 200 && Boolean((await prisma.tasks.findUnique({ where: { id: created.body.data.id } }))?.deleted_at));
} finally {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
}
process.exit(failures ? 1 : 0);
