/**
 * Temporary HTTP smoke test for attendance settings, schedule templates and the schedule matrix.
 * Requires SMOKE_DATABASE_URL / SMOKE_DIRECT_URL pointing at a scratch DB and SMOKE_ALLOW_SCHEMA_CHANGES=1.
 */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') {
  throw new Error('Set SMOKE_DATABASE_URL to an isolated scratch database and SMOKE_ALLOW_SCHEMA_CHANGES=1');
}
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DIRECT_URL || process.env.SMOKE_DATABASE_URL;

const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { scheduleTemplateRoutes } = await import('../modules/attendance/routes/schedule-templates.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { authenticate } = await import('../shared/middleware/auth.middleware.js');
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

await prisma.$executeRawUnsafe(`ALTER TABLE public.employees ADD COLUMN employee_code text, ADD COLUMN biometric_user_id text, ADD COLUMN employment_type text, ADD COLUMN contract_type text, ADD COLUMN default_work_location_id uuid`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.system_settings (id bigserial PRIMARY KEY, key text NOT NULL UNIQUE, value text, type text, updated_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.work_locations (id uuid PRIMARY KEY)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.schedule_templates (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, site_id uuid, site_name text DEFAULT 'All', monday text NOT NULL DEFAULT 'OFF', tuesday text NOT NULL DEFAULT 'OFF', wednesday text NOT NULL DEFAULT 'OFF', thursday text NOT NULL DEFAULT 'OFF', friday text NOT NULL DEFAULT 'OFF', saturday text NOT NULL DEFAULT 'OFF', sunday text NOT NULL DEFAULT 'OFF', days jsonb DEFAULT '{}', remark text, status text NOT NULL DEFAULT 'Active', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.schedule_template_assignments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), template_id uuid NOT NULL REFERENCES public.schedule_templates(id), employee_id uuid NOT NULL REFERENCES public.employees(id), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (template_id, employee_id))`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.attendance_records (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), employee_id uuid NOT NULL REFERENCES public.employees(id), date date NOT NULL, clock_in time, clock_out time, status text, hours_worked numeric(5,2), deleted_at timestamptz)`);
const TEMPLATE = '88888888-8888-4888-8888-888888888888';
await prisma.$executeRawUnsafe(`INSERT INTO public.schedule_templates (id, title) VALUES ('${TEMPLATE}', 'Weekday')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.attendance_records (employee_id, date, clock_in, status, hours_worked) VALUES ('${STAFF}', '2026-11-03', '09:05', 'late', 8), ('${OTHER_STAFF}', '2026-11-03', '09:00', 'ontime', 8)`);
// Scheduler also gets the attendance module for the matrix; a company-wide shifts role for settings.
await prisma.$executeRawUnsafe(`UPDATE public.app_roles SET allowed_modules = '{shifts,attendance}' WHERE id = 2`);

const app = express();
app.use(express.json());
app.use('/attendance', authenticate, scheduleTemplateRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}/attendance`;
const tokens = {
  admin: await tokenService.signAccessToken({ id: HQ_ADMIN, email: 'admin@test.local' }, SID.admin),
  scheduler: await tokenService.signAccessToken({ id: SCHEDULER, email: 'scheduler@test.local' }, SID.scheduler),
  staff: await tokenService.signAccessToken({ id: STAFF, email: 'staff@test.local' }, SID.staff),
};
interface SmokeBody { data?: any }
async function call(method: string, path: string, token: string, body?: object) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() as SmokeBody };
}

const unknownKey = await call('GET', '/settings/smtp_password', tokens.staff);
check('non-whitelisted setting keys are not readable', unknownKey.status === 404, unknownKey.body);
const empty = await call('GET', '/settings/schedule_templates', tokens.staff);
check('unset setting reads as null', empty.status === 200 && empty.body.data?.value === null, empty.body);
const staffSave = await call('PUT', '/settings/schedule_templates', tokens.staff, { value: [] });
check('user without the module cannot change settings', staffSave.status === 403, staffSave.body);
const branchSave = await call('PUT', '/settings/schedule_templates', tokens.scheduler, { value: [{ id: 't1' }] });
check('branch-bound role cannot change company-wide settings', branchSave.status === 403, branchSave.body);
const notArray = await call('PUT', '/settings/overtime_types', tokens.admin, { value: { code: 'x' } });
check('setting value must be an array', notArray.status === 400, notArray.body);
const adminSave = await call('PUT', '/settings/overtime_types', tokens.admin, { value: [{ code: 'OT-STD', rate: 1.5 }] });
const readBack = await call('GET', '/settings/overtime_types', tokens.staff);
check('global admin saves and anyone reads the setting', adminSave.status === 200 && JSON.parse(readBack.body.data?.value || '[]')[0]?.code === 'OT-STD', readBack.body);

const legacy = await call('GET', '/schedule-templates', tokens.staff);
check('legacy templates are listed', legacy.status === 200 && legacy.body.data?.length === 1, legacy.body);
const crossAssign = await call('PUT', `/schedule-templates/${TEMPLATE}/assignments`, tokens.scheduler, { employeeIds: [OTHER_STAFF] });
check('branch scheduler cannot assign another branch employee', crossAssign.status === 403, crossAssign.body);
const assign = await call('PUT', `/schedule-templates/${TEMPLATE}/assignments`, tokens.scheduler, { employeeIds: [STAFF, STAFF] });
check('branch scheduler assigns own-branch employees (duplicates collapsed)', assign.status === 200 && assign.body.data?.count === 1, assign.body);
await call('PUT', `/schedule-templates/${TEMPLATE}/assignments`, tokens.admin, { employeeIds: [STAFF, OTHER_STAFF] });
const wipe = await call('PUT', `/schedule-templates/${TEMPLATE}/assignments`, tokens.scheduler, { employeeIds: [] });
check('branch scheduler cannot wipe another branch\u2019s assignments', wipe.status === 403, wipe.body);
const staffAssign = await call('PUT', `/schedule-templates/${TEMPLATE}/assignments`, tokens.staff, { employeeIds: [STAFF] });
check('user without shifts module cannot assign', staffAssign.status === 403, staffAssign.body);

const badMonth = await call('GET', '/schedule-matrix?month=2026-13', tokens.scheduler);
check('invalid month rejected', badMonth.status === 400, badMonth.body);
const branchMatrix = await call('GET', '/schedule-matrix?month=2026-11', tokens.scheduler);
const branchIds = (branchMatrix.body.data?.employees || []).map((e: any) => e.id);
check('branch matrix shows only own-branch employees', branchMatrix.status === 200 && branchIds.includes(STAFF) && !branchIds.includes(OTHER_STAFF), branchIds);
check('branch matrix attendance excludes other branches', (branchMatrix.body.data?.attendance || []).every((r: any) => r.employee_id !== OTHER_STAFF) && branchMatrix.body.data?.attendance?.[0]?.clock_in === '09:05:00', branchMatrix.body.data?.attendance);
const staffMatrix = await call('GET', '/schedule-matrix?month=2026-11', tokens.staff);
check('user without attendance module sees only own row', staffMatrix.status === 200 && staffMatrix.body.data?.employees?.length === 1 && staffMatrix.body.data.employees[0].id === STAFF, staffMatrix.body.data?.employees);
const adminMatrix = await call('GET', '/schedule-matrix?month=2026-11', tokens.admin);
check('global admin matrix shows all employees', adminMatrix.body.data?.employees?.length === 4, adminMatrix.body.data?.employees?.length);

const branchDelete = await call('DELETE', `/schedule-templates/${TEMPLATE}`, tokens.scheduler);
check('branch-bound role cannot delete a template', branchDelete.status === 403, branchDelete.body);
const del = await call('DELETE', `/schedule-templates/${TEMPLATE}`, tokens.admin);
const after = await call('GET', '/schedule-templates', tokens.staff);
check('global admin deletes template and its assignments', del.status === 200 && after.body.data?.length === 0, after.body);

await prisma.$disconnect();
server.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
