/**
 * Smoke tests for server API prerequisites promised to Claude package 7.
 * Requires a disposable full-schema database and must never target the app database.
 */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') {
  throw new Error('Set SMOKE_DATABASE_URL to an isolated scratch database and SMOKE_ALLOW_SCHEMA_CHANGES=1');
}
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DIRECT_URL || process.env.SMOKE_DATABASE_URL;

const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { employeeRelationsRoutes } = await import('../routes/employees/employee-relations.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');

const BRANCH = '66666666-6666-4666-8666-666666666666';
const OTHER_BRANCH = '77777777-7777-4777-8777-777777777777';
const HR = '11111111-1111-4111-8111-111111111111';
const OTHER = '33333333-3333-4333-8333-333333333333';
const ADMIN = '44444444-4444-4444-8444-444444444444';
const COURSE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const CONFLICT_COURSE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
const LEGACY_COURSE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
const ROOM = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
const OTHER_ROOM = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
const SID_HR = '55555555-5555-4555-8555-555555555551';
const SID_OTHER = '55555555-5555-4555-8555-555555555552';
const SID_ADMIN = '55555555-5555-4555-8555-555555555553';
let failures = 0;
function check(name: string, condition: unknown) {
  if (condition) console.log(`ok   - ${name}`);
  else { failures++; console.log(`FAIL - ${name}`); }
}
const existing = await prisma.employees.count();
if (existing !== 0) {
  await prisma.$disconnect();
  throw new Error('Smoke test requires a scratch database with an empty employees table');
}

await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name, location) VALUES ('${BRANCH}', 'Main', ''), ('${OTHER_BRANCH}', 'Other', '')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, branch_id, employee_code) VALUES
  ('${HR}', 'Hana', 'HR', 'hr@test.local', '${BRANCH}', 'E1'),
  ('${OTHER}', 'Oli', 'Other', 'other@test.local', '${OTHER_BRANCH}', 'E2'),
  ('${ADMIN}', 'Ada', 'Admin', 'admin@test.local', '${BRANCH}', 'E3')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, name, branch_id, allowed_modules, performance_view_own_branch, task_view_own_branch) VALUES
  (901, 'Branch HR', '${BRANCH}', '{training,performance,employees}', true, true),
  (902, 'Other HR', '${OTHER_BRANCH}', '{training,performance,employees}', true, true),
  (903, 'Global Admin', null, '{*}', true, true)`);
await prisma.$executeRawUnsafe(`UPDATE public.app_roles SET is_admin = true WHERE id = 903`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES
  ('${HR}', 'hr@test.local', 901), ('${OTHER}', 'other@test.local', 902), ('${ADMIN}', 'admin@test.local', 903)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES
  ('${SID_HR}', '${HR}', 'h', now() + interval '1 hour'), ('${SID_OTHER}', '${OTHER}', 'o', now() + interval '1 hour'), ('${SID_ADMIN}', '${ADMIN}', 'a', now() + interval '1 hour')`);

await prisma.meeting_rooms.createMany({ data: [
  { id: ROOM, name: 'Training Room A', branch_id: BRANCH, capacity: 20 },
  { id: OTHER_ROOM, name: 'Other Room', branch_id: OTHER_BRANCH, capacity: 10 },
  { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3', name: 'Shared Room', branch_id: null, capacity: 12 },
] });
await prisma.training_courses.createMany({ data: [
  { id: COURSE, title: 'Safety Course', branch_id: BRANCH, scheduled_date: new Date('2026-11-12T00:00:00Z'), start_time: '13:00', end_time: '14:00', location: 'Training Room A' },
  { id: CONFLICT_COURSE, title: 'Overlap Course', branch_id: BRANCH, scheduled_date: new Date('2026-11-12T00:00:00Z'), start_time: '10:45', end_time: '11:15', location: 'Training Room A' },
  { id: LEGACY_COURSE, title: 'Legacy Course', branch_id: BRANCH, scheduled_date: new Date('2026-11-12T00:00:00Z'), start_time: '10:30', end_time: '11:30', location: 'Training Room A' },
] });
await prisma.room_bookings.create({ data: {
  room_id: ROOM, title: 'Team Meeting', booked_by: HR, date: new Date('2026-11-12T00:00:00Z'),
  start_time: new Date('1970-01-01T09:00:00Z'), end_time: new Date('1970-01-01T10:00:00Z'), status: 'approved',
} });
await prisma.tasks.createMany({ data: [
  { title: 'Done task', assigned_to: HR, assigned_by: HR, status: 'done', due_date: new Date('2026-10-01T00:00:00Z') },
  { title: 'Overdue task', assigned_to: HR, assigned_by: HR, status: 'todo', due_date: new Date('2026-10-01T00:00:00Z') },
  { title: 'Open task', assigned_to: HR, assigned_by: HR, status: 'todo', due_date: new Date('2026-12-01T00:00:00Z') },
] });

const app = express();
app.use(express.json());
app.use('/hr', employeeRelationsRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}/hr`;
const tokens = {
  hr: await tokenService.signAccessToken({ id: HR, email: 'hr@test.local' }, SID_HR),
  other: await tokenService.signAccessToken({ id: OTHER, email: 'other@test.local' }, SID_OTHER),
  admin: await tokenService.signAccessToken({ id: ADMIN, email: 'admin@test.local' }, SID_ADMIN),
};
async function call(method: string, path: string, token: string, body?: object) {
  const response = await fetch(`${baseUrl}${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: await response.json() as { data?: any } };
}

try {
  const rooms = await call('GET', '/training/rooms?branchId=' + BRANCH, tokens.hr);
  check('training room list includes own and shared rooms only', rooms.status === 200 && rooms.body.data.length === 2);
  check('training room list refuses foreign branch filter', (await call('GET', `/training/rooms?branchId=${OTHER_BRANCH}`, tokens.hr)).status === 403);
  const schedule = await call('GET', `/training/rooms/${ROOM}/schedule?date=2026-11-12&branchId=${BRANCH}`, tokens.hr);
  check('room schedule merges persisted bookings and unbooked course slots', schedule.status === 200 && schedule.body.data.length >= 3 && schedule.body.data[0].start_time === '09:00' && schedule.body.data.some((item: any) => item.title.includes('Legacy Course')));
  check('foreign room schedule is hidden', (await call('GET', `/training/rooms/${OTHER_ROOM}/schedule?date=2026-11-12&branchId=${BRANCH}`, tokens.hr)).status === 404);
  check('course room booking detects a schedule conflict', (await call('PUT', `/training/courses/${CONFLICT_COURSE}/room-booking`, tokens.hr, { room_id: ROOM, attendees_count: 8 })).status === 409);
  const created = await call('PUT', `/training/courses/${COURSE}/room-booking`, tokens.hr, { room_id: ROOM, attendees_count: 8, special_requirements: 'Projector', refreshments: 'Water' });
  check('training course room booking is created pending approval', created.status === 201 && created.body.data.booking.status === 'pending' && created.body.data.booking.booked_by === HR);
  check('training booking sync updates rather than duplicating', (await call('PUT', `/training/courses/${COURSE}/room-booking`, tokens.hr, { room_id: ROOM, attendees_count: 9 })).status === 200 && await prisma.room_bookings.count({ where: { title: '🎓 Training: Safety Course', deleted_at: null } }) === 1);
  const taskStats = await call('GET', `/performance/employees/${HR}/task-stats`, tokens.hr);
  check('performance task stats return only aggregate fields', taskStats.status === 200 && taskStats.body.data.total === 3 && taskStats.body.data.done === 1 && taskStats.body.data.overdue === 1);
  check('performance task stats respect task view flags and branch scope', (await call('GET', `/performance/employees/${OTHER}/task-stats`, tokens.hr)).status === 403);
  check('branch user can read movement status types', (await call('GET', '/movements/change-status-types', tokens.hr)).status === 200);
  check('branch user cannot change company movement status types', (await call('PUT', '/movements/change-status-types', tokens.hr, { items: [] })).status === 403);
  const savedTypes = await call('PUT', '/movements/change-status-types', tokens.admin, { items: [{ id: 'cst-1', name: 'Promotion', change_contract: false, status: 'active', display_order: 1 }] });
  check('global admin can save movement status types', savedTypes.status === 200 && (await call('GET', '/movements/change-status-types', tokens.hr)).body.data[0]?.name === 'Promotion');
  check('training course booking can be removed without hard deletion', (await call('DELETE', `/training/courses/${COURSE}/room-booking`, tokens.hr)).status === 200 && await prisma.room_bookings.count({ where: { title: '🎓 Training: Safety Course', deleted_at: null } }) === 0);
} finally {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
}
process.exit(failures ? 1 : 0);
