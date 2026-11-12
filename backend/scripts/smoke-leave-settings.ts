/**
 * Temporary HTTP smoke test for leave type settings and entitlement rules.
 * Requires SMOKE_DATABASE_URL / SMOKE_DIRECT_URL pointing at a scratch DB and SMOKE_ALLOW_SCHEMA_CHANGES=1.
 */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') {
  throw new Error('Set SMOKE_DATABASE_URL to an isolated scratch database and SMOKE_ALLOW_SCHEMA_CHANGES=1');
}
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DIRECT_URL || process.env.SMOKE_DATABASE_URL;

const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { leaveSettingsRoutes } = await import('../modules/leave/routes/leave-settings.routes.js');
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

await prisma.$executeRawUnsafe(`CREATE TABLE public.leave_types (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, name text NOT NULL, period_type text NOT NULL DEFAULT 'daily', rate numeric NOT NULL DEFAULT 1.0, allow_compensatory boolean NOT NULL DEFAULT false, is_unpaid boolean NOT NULL DEFAULT false, eligible_for text NOT NULL DEFAULT 'both', excluded_contract_types text[] NOT NULL DEFAULT '{}', request_in_advance boolean NOT NULL DEFAULT false, require_attachment boolean NOT NULL DEFAULT false, is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.leave_entitlement_rules (id text PRIMARY KEY, code text NOT NULL UNIQUE, name text NOT NULL, leave_type_codes text[] NOT NULL DEFAULT '{}', total_employee integer DEFAULT 0, remark text DEFAULT '', status text NOT NULL DEFAULT 'Active', target_criteria jsonb DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`);

const app = express();
app.use(express.json());
app.use('/reference', authenticate, leaveSettingsRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}/reference`;
const tokens = {
  manager: await tokenService.signAccessToken({ id: MANAGER, email: 'manager@test.local' }, SID.manager),
  staff: await tokenService.signAccessToken({ id: STAFF, email: 'staff@test.local' }, SID.staff),
  admin: await tokenService.signAccessToken({ id: ADMIN, email: 'admin@test.local' }, ADMIN_SID),
};
async function call(method: string, path: string, token: string, body?: object) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() as { data?: any } };
}
const type = { code: 'AL', name: 'Annual Leave', period_type: 'daily', rate: 1, allow_compensatory: false, is_unpaid: false, eligible_for: 'both', excluded_contract_types: [], request_in_advance: true, require_attachment: false, is_active: true, default_days: 18 };
const rule = { id: 'rule-local', code: 'Local', name: 'Local Rule', leave_type_codes: ['AL'], total_employee: 0, remark: '', status: 'Active', target_criteria: { type: 'nationality', values: ['Khmer'] } };

check('branch leave manager cannot save leave types', (await call('PUT', '/leave-types', tokens.manager, type)).status === 403);
const saved = await call('PUT', '/leave-types', tokens.admin, type);
check('global admin saves a leave type (rate numeric)', saved.status === 200 && saved.body.data?.rate === 1, saved.body);
const list = await call('GET', '/leave-types/settings', tokens.staff);
check('signed-in users list all leave type settings', list.status === 200 && list.body.data?.length === 1, list.body);
const edit = await call('PUT', '/leave-types', tokens.admin, { ...type, id: saved.body.data?.id, name: 'Annual', created_at: 'x' });
check('global admin updates a leave type by id', edit.status === 200 && edit.body.data?.name === 'Annual', edit.body);
check('unknown leave type fields rejected', (await call('PUT', '/leave-types', tokens.admin, { ...type, code: 'X1', hack: true })).status === 400);
check('staff cannot save entitlement rules', (await call('PUT', '/leave-entitlement-rules', tokens.staff, rule)).status === 403);
check('global admin saves an entitlement rule', (await call('PUT', '/leave-entitlement-rules', tokens.admin, rule)).status === 200);
const toggled = await call('PATCH', '/leave-entitlement-rules/rule-local/toggle', tokens.admin);
check('global admin toggles a rule', toggled.status === 200 && toggled.body.data?.status === 'Disabled', toggled.body);
check('manager cannot toggle a rule', (await call('PATCH', '/leave-entitlement-rules/rule-local/toggle', tokens.manager)).status === 403);
check('manager cannot delete a rule', (await call('DELETE', '/leave-entitlement-rules/rule-local', tokens.manager)).status === 403);
check('global admin deletes a rule', (await call('DELETE', '/leave-entitlement-rules/rule-local', tokens.admin)).status === 200);
check('deleting a missing rule returns 404', (await call('DELETE', '/leave-entitlement-rules/rule-local', tokens.admin)).status === 404);
const rules = await call('GET', '/leave-entitlement-rules', tokens.staff);
check('signed-in users list entitlement rules', rules.status === 200 && rules.body.data?.length === 0, rules.body);

await prisma.$disconnect();
server.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
