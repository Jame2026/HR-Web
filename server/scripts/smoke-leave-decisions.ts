/**
 * Temporary HTTP smoke test for the leave decision endpoints (step 11-14 verification).
 * Run inside the api container with SMOKE_DATABASE_URL / SMOKE_DIRECT_URL pointing at a scratch DB.
 */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') {
  throw new Error('Set SMOKE_DATABASE_URL to an isolated scratch database and SMOKE_ALLOW_SCHEMA_CHANGES=1');
}
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DIRECT_URL || process.env.SMOKE_DATABASE_URL;

const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { leaveRoutes } = await import('../modules/leave/routes/leave.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../modules/auth/services/token.service.js');

const REQUESTER = '11111111-1111-4111-8111-111111111111';
const APPROVER1 = '22222222-2222-4222-8222-222222222222';
const APPROVER2 = '33333333-3333-4333-8333-333333333333';
const LEAVE = '44444444-4444-4444-8444-444444444444';
const SID1 = '55555555-5555-4555-8555-555555555551';
const SID2 = '55555555-5555-4555-8555-555555555552';
const SIDR = '55555555-5555-4555-8555-555555555553';
const HR = '66666666-6666-4666-8666-666666666666';

let failures = 0;
function check(name: string, cond: unknown, extra?: unknown) {
  if (cond) console.log(`ok   - ${name}`);
  else { failures++; console.log(`FAIL - ${name}`, extra ?? ''); }
}

// --- seed stubs + data ---
const existingTables = await prisma.$queryRaw<Array<{ count: bigint }>>`
  SELECT count(*) AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`;
if (Number(existingTables[0].count) !== 0) {
  await prisma.$disconnect();
  throw new Error('Smoke test requires a fresh scratch database with no public tables');
}
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.employees (id uuid PRIMARY KEY, deleted_at timestamptz, status text NOT NULL DEFAULT 'active')`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.leave_requests (id uuid PRIMARY KEY, employee_id uuid NOT NULL REFERENCES public.employees(id), status text NOT NULL DEFAULT 'pending', reason text, days numeric NOT NULL DEFAULT 0, deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`ALTER TABLE public.leave_requests ADD COLUMN IF NOT EXISTS leave_type text NOT NULL DEFAULT 'annual', ADD COLUMN IF NOT EXISTS start_date date, ADD COLUMN IF NOT EXISTS end_date date`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.leave_decision_policies (leave_request_id uuid PRIMARY KEY REFERENCES public.leave_requests(id), policy_snapshot jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.leave_decision_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), leave_request_id uuid NOT NULL REFERENCES public.leave_requests(id), actor_employee_id uuid NOT NULL REFERENCES public.employees(id), idempotency_key uuid NOT NULL, action text NOT NULL CHECK (action IN ('endorse', 'approve', 'reject')), step_id text NOT NULL, note text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (actor_employee_id, idempotency_key))`);
await prisma.$executeRawUnsafe(`ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS first_name text, ADD COLUMN IF NOT EXISTS last_name text, ADD COLUMN IF NOT EXISTS display_name text, ADD COLUMN IF NOT EXISTS full_name text, ADD COLUMN IF NOT EXISTS employee_code text, ADD COLUMN IF NOT EXISTS email text, ADD COLUMN IF NOT EXISTS role text, ADD COLUMN IF NOT EXISTS reports_to uuid, ADD COLUMN IF NOT EXISTS line_manager uuid, ADD COLUMN IF NOT EXISTS branch_id uuid, ADD COLUMN IF NOT EXISTS bu_full_name text, ADD COLUMN IF NOT EXISTS site text, ADD COLUMN IF NOT EXISTS department text, ADD COLUMN IF NOT EXISTS position text, ADD COLUMN IF NOT EXISTS employment_type text`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.user_sessions (id uuid PRIMARY KEY, user_id uuid NOT NULL, refresh_token_hash varchar(128) NOT NULL, user_agent text, ip text, expires_at timestamptz NOT NULL, revoked_at timestamptz, rotated_at timestamptz, created_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.system_settings (id bigserial PRIMARY KEY, key text NOT NULL UNIQUE, value text, type text, updated_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.user_role_assignments (id bigserial PRIMARY KEY, user_id uuid, email text NOT NULL, display_name text, role_id bigint, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz, deleted_by text)`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.app_roles (id bigserial PRIMARY KEY, name text NOT NULL, description text, color text, is_admin boolean NOT NULL DEFAULT false, allowed_modules text[] NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), self_service_all_employees boolean NOT NULL DEFAULT false, leave_view_all_employees boolean NOT NULL DEFAULT false, payroll_view_all_employees boolean NOT NULL DEFAULT false, attendance_view_all_employees boolean NOT NULL DEFAULT false, performance_view_all_employees boolean NOT NULL DEFAULT false, disciplinary_view_all_employees boolean NOT NULL DEFAULT false, leave_view_own_branch boolean NOT NULL DEFAULT false, attendance_view_own_branch boolean NOT NULL DEFAULT false, performance_view_own_branch boolean NOT NULL DEFAULT false, disciplinary_view_own_branch boolean NOT NULL DEFAULT false, task_view_all_employees boolean NOT NULL DEFAULT false, task_view_own_branch boolean NOT NULL DEFAULT false, employees_manage boolean NOT NULL DEFAULT false, meeting_rooms_approve boolean NOT NULL DEFAULT false, leave_approve boolean NOT NULL DEFAULT false, attendance_notify boolean NOT NULL DEFAULT false, hiring_requests_branch_approve boolean NOT NULL DEFAULT false, hiring_requests_hr_review boolean NOT NULL DEFAULT false, hiring_requests_hr_admin_approve boolean NOT NULL DEFAULT false, hiring_requests_chairman_approve boolean NOT NULL DEFAULT false, branch_id uuid, work_location_id uuid, candidate_approval_ceo_sign boolean NOT NULL DEFAULT false, candidate_approval_hr_sign boolean NOT NULL DEFAULT false, candidate_approval_director_sign boolean NOT NULL DEFAULT false, candidate_approval_chairwoman_sign boolean NOT NULL DEFAULT false, exit_manage_settings boolean NOT NULL DEFAULT false, employee_manage_settings boolean NOT NULL DEFAULT false, disciplinary_manage_settings boolean NOT NULL DEFAULT false, leave_manager_endorse boolean NOT NULL DEFAULT false, leave_bu_admin_endorse boolean NOT NULL DEFAULT false, category text)`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.audit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), module text NOT NULL, action text NOT NULL, entity_type text, entity_id uuid, actor_name text, actor_role text, description text, metadata jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), branch_id uuid)`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.notifications (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, message text, type text NOT NULL DEFAULT 'info', source text, is_read boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), entity_id uuid, recipient_user_id uuid, branch_id uuid)`);
await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS public.leave_approval_groups (id text PRIMARY KEY, flow_name text NOT NULL, sort_order integer NOT NULL DEFAULT 15, sites text[] NOT NULL DEFAULT '{}', departments text[] NOT NULL DEFAULT '{}', positions text[] NOT NULL DEFAULT '{}', employee_types text[] NOT NULL DEFAULT '{}', steps jsonb NOT NULL DEFAULT '[]', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), business_units text[] NOT NULL DEFAULT '{}')`);

await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, role, status, reports_to) VALUES ('${REQUESTER}','Smoke','Requester','requester@test.local','Staff','active',null),('${APPROVER1}','Approver','One','approver1@test.local','Manager','active','${REQUESTER}'),('${APPROVER2}','Approver','Two','approver2@test.local','Director','active',null) ON CONFLICT (id) DO UPDATE SET first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, email, role, status, employee_code) VALUES ('${HR}','reviewer@test.local','HR','active','HR-001')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, role, status, reports_to) VALUES ('${REQUESTER}','Smoke','Requester','requester@test.local','Staff','active',null) ON CONFLICT (id) DO UPDATE SET reports_to = EXCLUDED.reports_to`);
await prisma.$executeRawUnsafe(`UPDATE public.employees SET reports_to = '${APPROVER1}' WHERE id = '${REQUESTER}'`);
await prisma.$executeRawUnsafe(`INSERT INTO public.leave_requests (id, employee_id, status, days, start_date, end_date) VALUES ('${LEAVE}','${REQUESTER}','pending',2, DATE '2026-10-30', DATE '2026-10-31') ON CONFLICT (id) DO NOTHING`);
await prisma.$executeRawUnsafe(`INSERT INTO public.leave_approval_groups (id, flow_name, sort_order, sites, departments, positions, employee_types, business_units, steps) VALUES ('grp-smoke','Smoke Flow',1,'{All}','{All}','{All}','{All}','{All}','[{"id":"s1","step":1,"flowType":"Employee","employeeId":"${APPROVER1}","condition":">=0","approvalCondition":"AND","conditionPrefix":"","flowTitle":"Notified to","description":"Manager","displayInPrint":true},{"id":"s2","step":2,"flowType":"Employee","employeeId":"${APPROVER2}","condition":">=0","approvalCondition":"AND","conditionPrefix":"AND","flowTitle":"Notified to","description":"Director","displayInPrint":true}]') ON CONFLICT (id) DO UPDATE SET steps = EXCLUDED.steps`);
await prisma.$executeRawUnsafe(`INSERT INTO public.system_settings (key, value, type) VALUES ('leave_hr_reviewer_ids','["HR-001"]','json') ON CONFLICT (key) DO NOTHING`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, display_name) VALUES ('${REQUESTER}','requester@test.local','Smoke Requester') ON CONFLICT DO NOTHING`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, display_name) VALUES ('${HR}','reviewer@test.local','Smoke Reviewer')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${SID1}','${APPROVER1}','smoke1',now() + interval '1 hour'),('${SID2}','${APPROVER2}','smoke2',now() + interval '1 hour'),('${SIDR}','${REQUESTER}','smoker',now() + interval '1 hour') ON CONFLICT (id) DO NOTHING`);

// --- app ---
const app = express();
app.use(express.json());
app.use('/leaves', leaveRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}`;

const token1 = await tokenService.signAccessToken({ id: APPROVER1, email: 'approver1@test.local' }, SID1);
const token2 = await tokenService.signAccessToken({ id: APPROVER2, email: 'approver2@test.local' }, SID2);
const tokenR = await tokenService.signAccessToken({ id: REQUESTER, email: 'requester@test.local' }, SIDR);
const mismatchedToken = await tokenService.signAccessToken({ id: REQUESTER, email: 'requester@test.local' }, SID1);

interface SmokeBody { data?: { evaluation?: { state?: string; step?: number; eligibleStepIds?: string[] }; action?: string; status?: string; replayed?: boolean } }

async function getState(token: string) {
  const res = await fetch(`${baseUrl}/leaves/${LEAVE}/decision-state`, { headers: { Authorization: `Bearer ${token}` } });
  return { status: res.status, body: await res.json() as SmokeBody };
}
async function decide(token: string, payload: object, key?: string) {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  if (key) headers['Idempotency-Key'] = key;
  const res = await fetch(`${baseUrl}/leaves/${LEAVE}/decision`, { method: 'POST', headers, body: JSON.stringify(payload) });
  return { status: res.status, body: await res.json() as SmokeBody };
}

const key1 = crypto.randomUUID();

// Step 14 boundaries: no token, requester (self), wrong-stage approver
const anon = await getState('x');
check('unauthenticated request rejected', anon.status === 401, anon);
const mismatch = await getState(mismatchedToken);
check('token with another user’s session rejected', mismatch.status === 401, mismatch.body);
const self = await getState(tokenR);
check('requester sees own request state but cannot act', self.body?.data?.evaluation?.state === 'pending' && (self.body?.data?.evaluation?.eligibleStepIds ?? []).length === 0, self.body);

const st1 = await getState(token1);
check('approver1 pending at stage 1 with eligible step s1', st1.status === 200 && st1.body?.data?.evaluation?.state === 'pending' && st1.body?.data?.evaluation?.step === 1 && st1.body?.data?.evaluation?.eligibleStepIds?.includes('s1'), st1.body);

const st2 = await getState(token2);
check('approver2 (non-supervisor) is not yet authorized to view the request', st2.status === 403, st2.body);

// Step 11/13: missing idempotency key, then endorse, then replay
const noKey = await decide(token1, { action: 'approve', stepId: 's1', note: '' });
check('decision without Idempotency-Key rejected', noKey.status === 400, noKey.body);

const endorse = await decide(token1, { action: 'approve', stepId: 's1', note: 'looks good' }, key1);
check('approver1 endorse returns action=endorse, status stays pending', endorse.status === 200 && endorse.body?.data?.action === 'endorse' && endorse.body?.data?.status === 'pending', endorse.body);

const replay = await decide(token1, { action: 'approve', stepId: 's1', note: 'looks good' }, key1);
check('idempotent replay returns replayed=true', replay.status === 200 && replay.body?.data?.replayed === true, replay.body);

const st3 = await getState(token2);
check('approver2 now eligible at stage 2 (s2)', st3.body?.data?.evaluation?.step === 2 && st3.body?.data?.evaluation?.eligibleStepIds?.includes('s2'), st3.body);

const wrongStage = await decide(token1, { action: 'approve', stepId: 's1', note: '' }, crypto.randomUUID());
check('approver1 cannot act again at stage 2', wrongStage.status === 403, wrongStage.body);

const reject = await decide(token2, { action: 'reject', stepId: 's2', note: 'coverage too short' }, crypto.randomUUID());
check('approver2 rejection finalizes request as rejected', reject.status === 200 && reject.body?.data?.action === 'reject' && reject.body?.data?.status === 'rejected', reject.body);

const afterFinal = await decide(token2, { action: 'approve', stepId: 's2', note: '' }, crypto.randomUUID());
check('no further decisions after final rejection', afterFinal.status === 409, afterFinal.body);

const events = await prisma.$queryRawUnsafe<{ count: bigint }[]>(`SELECT count(*) AS count FROM public.leave_decision_events WHERE leave_request_id = '${LEAVE}'`);
check('exactly two decision events recorded', Number(events[0].count) === 2, events);

const audits = await prisma.$queryRawUnsafe<Array<{ action: string; actor_name: string }>>(`SELECT action, actor_name FROM public.audit_logs WHERE entity_id = '${LEAVE}' ORDER BY created_at`);
check('two audit entries recorded (endorse + reject)', audits.length === 2 && audits[0].action === 'updated' && audits[1].action === 'rejected', audits);
const notifs = await prisma.$queryRawUnsafe<Array<{ title: string }>>(`SELECT title FROM public.notifications WHERE entity_id = '${LEAVE}' ORDER BY created_at`);
check('requester and HR reviewer notified', notifs.length === 3 && notifs.some((item) => item.title.includes('HR Approval')) && notifs.some((item) => item.title === 'Leave Rejected'), notifs);

await prisma.$disconnect();
server.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
