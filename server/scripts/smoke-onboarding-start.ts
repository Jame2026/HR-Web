/**
 * Temporary HTTP smoke test for POST /onboarding/start (candidate hire and employee start in one transaction).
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
const { onboardingRoutes } = await import('../routes/onboarding/onboarding.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');

const HR = '11111111-1111-4111-8111-111111111111';
const NOHIRE = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const OTHER_EMP = '44444444-4444-4444-8444-444444444444';
const USERS = [HR, NOHIRE, STAFF];
const EMAILS = ['hr@test.local', 'nohire@test.local', 'staff@test.local'];
const ROLE_IDS = [951, 952];
const BRANCH = '66666666-6666-4666-8666-666666666666';
const OTHER = '77777777-7777-4777-8777-777777777777';
const JOB = 'a0000000-0000-4000-8000-000000000001';
const CAND = 'c0000000-0000-4000-8000-000000000001';
const CAND_CLASH = 'c0000000-0000-4000-8000-000000000002';
const CAND_STAFF = 'c0000000-0000-4000-8000-000000000003';
const sid = (i: number) => `55555555-5555-4555-8555-55555555558${i}`;

let failures = 0;
function check(name: string, cond: unknown, extra?: unknown) {
  if (cond) console.log(`ok   - ${name}`);
  else { failures++; console.log(`FAIL - ${name}`, extra ?? ''); }
}

if (await prisma.employees.count() !== 0) {
  await prisma.$disconnect();
  throw new Error('Smoke test requires a scratch database with an empty employees table');
}
await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name, location) VALUES ('${BRANCH}', 'Main', ''), ('${OTHER}', 'Other', '')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, branch_id, employee_code) VALUES
  ('${HR}', 'Hana', 'HR', '${EMAILS[0]}', '${BRANCH}', 'O1'), ('${NOHIRE}', 'Nim', 'Nohire', '${EMAILS[1]}', '${BRANCH}', 'O2'),
  ('${STAFF}', 'Sam', 'Staff', '${EMAILS[2]}', '${BRANCH}', 'O3'), ('${OTHER_EMP}', 'Oli', 'Other', 'clash@test.local', '${OTHER}', 'O4')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, name, branch_id, allowed_modules, is_admin) VALUES
  (951, 'Branch HR', '${BRANCH}', '{hire,onboarding,employees}', false), (952, 'Branch Onboarding', '${BRANCH}', '{onboarding,employees}', false)`);
const roleOf = [951, 952, null];
for (let i = 0; i < 3; i++) {
  if (roleOf[i]) await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${USERS[i]}', '${EMAILS[i]}', ${roleOf[i]})`);
  await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${sid(i)}', '${USERS[i]}', 'o${i}', now() + interval '1 hour')`);
}
await prisma.job_postings.create({ data: { id: JOB, title: 'Clerk', department: 'Ops', branch_id: BRANCH } as never });
const docs = [
  { name: 'Photo 4x6', url: 'https://files.test/photo.jpg', doc_slot_key: 'photo_4x6' },
  { name: 'National ID', url: 'https://files.test/id.jpg', doc_slot_key: 'national_id_front' },
];
await prisma.candidates.create({ data: { id: CAND, full_name: 'Dara Sok', email: 'dara@test.local', job_posting_id: JOB, stage: 'offer', resume_url: 'https://files.test/cv.pdf', resume_name: 'cv.pdf', documents: docs } as never });
await prisma.candidates.create({ data: { id: CAND_CLASH, full_name: 'Clash Person', email: 'clash@test.local', job_posting_id: JOB, stage: 'offer' } as never });
await prisma.candidates.create({ data: { id: CAND_STAFF, full_name: 'Sam Staff', email: EMAILS[2], job_posting_id: JOB, stage: 'hired', resume_url: 'https://files.test/sam.pdf', resume_name: 'sam.pdf' } as never });
await prisma.candidate_applications.create({ data: { candidate_id: CAND, job_posting_id: JOB, stage: 'offer' } as never });

const app = express();
app.use(express.json());
app.use('/onboarding', onboardingRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}`;
const [hr, nohire, staff] = await Promise.all(USERS.map((id, i) => tokenService.signAccessToken({ id, email: EMAILS[i] }, sid(i))));
async function start(token: string, body: object) {
  const res = await fetch(`${baseUrl}/onboarding/start`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, body: await res.json().catch(() => ({})) as { data?: any } };
}

try {
  check('both ids are rejected', (await start(hr, { candidateId: CAND, employeeId: STAFF })).status === 400);
  check('no id is rejected', (await start(hr, {})).status === 400);
  check('staff without modules cannot start', (await start(staff, { employeeId: STAFF })).status === 403);
  check('onboarding without hire cannot hire a candidate', (await start(nohire, { candidateId: CAND })).status === 403);
  check('HR cannot hire into another branch', (await start(hr, { candidateId: CAND, branchId: OTHER })).status === 403);

  const hired = await start(hr, { candidateId: CAND, joinDate: '2026-11-15', requestedBy: 'Hana HR' });
  const emp = await prisma.employees.findFirst({ where: { candidate_id: CAND } });
  const cand = await prisma.candidates.findUnique({ where: { id: CAND } });
  const appRow = await prisma.candidate_applications.findFirst({ where: { candidate_id: CAND } });
  check('hiring creates the employee', hired.status === 201 && emp?.status === 'onboarding' && emp.branch_id === BRANCH && emp.first_name === 'Dara' && emp.avatar_url === 'https://files.test/photo.jpg', hired.body);
  check('join date is kept', emp?.join_date?.toISOString().slice(0, 10) === '2026-11-15');
  check('candidate and application are marked hired', cand?.stage === 'hired' && appRow?.stage === 'hired' && appRow?.outcome === 'hired');
  const requestId = hired.body.data?.request?.id;
  const docsMade = await prisma.onboarding_documents.findMany({ where: { onboarding_request_id: requestId } });
  const tasksMade = await prisma.onboarding_checklist_tasks.findMany({ where: { onboarding_request_id: requestId } });
  check('CV and ID are transferred as completed documents', docsMade.some((d) => d.document_name === 'Candidate CV & Credentials' && d.status === 'complete') && docsMade.some((d) => d.document_name === 'ID Verification' && d.status === 'complete'));
  check('templates and checklist are created', docsMade.length === 19 && tasksMade.length === 17 && tasksMade.some((t) => t.task_name.startsWith('Verify National ID') && t.completed), { docs: docsMade.length, tasks: tasksMade.length });
  check('request records who asked', hired.body.data?.request?.requested_by === 'Hana HR');

  const again = await start(hr, { candidateId: CAND });
  check('hiring again reuses the employee and request', again.status === 200 && again.body.data?.created === false && again.body.data?.request?.id === requestId
    && await prisma.employees.count({ where: { candidate_id: CAND } }) === 1 && await prisma.onboarding_requests.count({ where: { employee_id: emp?.id } }) === 1);

  const clash = await start(hr, { candidateId: CAND_CLASH });
  const other = await prisma.employees.findUnique({ where: { id: OTHER_EMP } });
  check('a candidate email cannot take over another branch\'s employee', clash.status === 403 && other?.branch_id === OTHER && other?.candidate_id === null && other?.status !== 'onboarding', clash.body);
  check('nothing is left behind by the refused hire', (await prisma.candidates.findUnique({ where: { id: CAND_CLASH } }))?.stage === 'offer');

  check('cannot start another branch\'s employee', (await start(hr, { employeeId: OTHER_EMP })).status === 404 || (await start(hr, { employeeId: OTHER_EMP })).status === 403);
  const [a, b] = await Promise.all([start(nohire, { employeeId: STAFF }), start(nohire, { employeeId: STAFF })]);
  check('double start opens one request', [a.status, b.status].sort().join() === '200,201' && await prisma.onboarding_requests.count({ where: { employee_id: STAFF } }) === 1, [a.status, b.status, a.body, b.body]);
  const sam = await prisma.employees.findUnique({ where: { id: STAFF } });
  check('employee start pulls the matching candidate\'s CV', sam?.resume_url === 'https://files.test/sam.pdf' && sam?.candidate_id === CAND_STAFF && sam?.status === 'onboarding');
  check('employee start is audited', await prisma.audit_logs.count({ where: { module: 'onboarding', actor_name: { in: EMAILS } } }) === 2);
  const files = async (token: string, ids: string[]) => {
    const res = await fetch(`${baseUrl}/onboarding/requests/candidate-files?requestIds=${ids.join(',')}`, { headers: { Authorization: `Bearer ${token}` } });
    return { status: res.status, body: await res.json().catch(() => ({})) as { data?: any } };
  };
  const samReq = (await prisma.onboarding_requests.findFirst({ where: { employee_id: STAFF } }))!.id;
  const hrFiles = await files(hr, [requestId, samReq]);
  check('HR gets candidate files for branch requests', hrFiles.status === 200 && hrFiles.body.data?.[requestId]?.documents?.length === 2 && hrFiles.body.data?.[samReq]?.resume_url === 'https://files.test/sam.pdf', hrFiles.body);
  const staffFiles = await files(staff, [requestId, samReq]);
  check('staff see only their own request\'s files', staffFiles.status === 200 && !staffFiles.body.data?.[requestId] && Boolean(staffFiles.body.data?.[samReq]), staffFiles.body);
  check('bad request ids are rejected', (await files(hr, ['nope'])).status === 400);
} finally {
  server.close();
  const empIds = (await prisma.employees.findMany({ where: { OR: [{ id: { in: [...USERS, OTHER_EMP] } }, { candidate_id: { in: [CAND, CAND_CLASH, CAND_STAFF] } }] }, select: { id: true } })).map((e) => e.id);
  const reqIds = (await prisma.onboarding_requests.findMany({ where: { employee_id: { in: empIds } }, select: { id: true } })).map((r) => r.id);
  await prisma.onboarding_checklist_tasks.deleteMany({ where: { onboarding_request_id: { in: reqIds } } });
  await prisma.onboarding_documents.deleteMany({ where: { onboarding_request_id: { in: reqIds } } });
  await prisma.onboarding_requests.deleteMany({ where: { id: { in: reqIds } } });
  await prisma.audit_logs.deleteMany({ where: { actor_name: { in: EMAILS } } });
  await prisma.candidate_applications.deleteMany({ where: { candidate_id: { in: [CAND, CAND_CLASH, CAND_STAFF] } } });
  await prisma.user_sessions.deleteMany({ where: { user_id: { in: USERS } } });
  await prisma.user_role_assignments.deleteMany({ where: { role_id: { in: ROLE_IDS } } });
  await prisma.app_roles.deleteMany({ where: { id: { in: ROLE_IDS } } });
  await prisma.employees.deleteMany({ where: { id: { in: empIds } } });
  await prisma.candidates.deleteMany({ where: { id: { in: [CAND, CAND_CLASH, CAND_STAFF] } } });
  await prisma.job_postings.deleteMany({ where: { id: JOB } });
  await prisma.branches.deleteMany({ where: { id: { in: [BRANCH, OTHER] } } });
  await prisma.$disconnect();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
