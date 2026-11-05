/**
 * HTTP smoke test for candidate reads, ratings, soft deletion and concurrent document appends.
 * Needs a scratch DB built from the full Prisma schema (see docs/MIGRATION_WORK_SPLIT.md):
 * SMOKE_DATABASE_URL, SMOKE_ALLOW_SCHEMA_CHANGES=1. Run only against a disposable database; the caller drops it afterward.
 */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') {
  throw new Error('Set SMOKE_DATABASE_URL to an isolated scratch database and SMOKE_ALLOW_SCHEMA_CHANGES=1');
}
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DIRECT_URL || process.env.SMOKE_DATABASE_URL;

const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { corsSecurity } = await import('../middleware/security/cors.middleware.js');
const { recruitmentRoutes } = await import('../routes/recruitment/recruitment.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');

const HR = '11111111-1111-4111-8111-111111111111';
const STAFF = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const BRANCH = '66666666-6666-4666-8666-666666666666';
const OTHER_BRANCH = '77777777-7777-4777-8777-777777777777';
const PAY = '44444444-4444-4444-8444-444444444444';
const SID = { hr: '55555555-5555-4555-8555-555555555551', staff: '55555555-5555-4555-8555-555555555552', pay: '55555555-5555-4555-8555-555555555553' };

let failures = 0;
function check(name: string, cond: unknown, extra?: unknown) {
  if (cond) console.log(`ok   - ${name}`);
  else { failures++; console.log(`FAIL - ${name}`, extra ?? ''); }
}

const existing = await prisma.employees.count();
if (existing !== 0) {
  await prisma.$disconnect();
  throw new Error('Smoke test requires a scratch database with an empty employees table');
}
await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name, location) VALUES ('${BRANCH}', 'Main', ''), ('${OTHER_BRANCH}', 'Other', '')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, branch_id, employee_code, basic_salary, national_id_number, bank_accounts, phone) VALUES
  ('${HR}', 'Hana', 'HR', 'hr@test.local', '${BRANCH}', 'E1', 2000, 'N-HR', '[{"number":"111"}]', '011'),
  ('${STAFF}', 'Sam', 'Staff', 'staff@test.local', '${BRANCH}', 'E2', 900, 'N-ST', '[{"number":"222"}]', '012'),
  ('${OTHER}', 'Oli', 'Other', 'other@test.local', '${OTHER_BRANCH}', 'E3', 950, 'N-OT', '[{"number":"333"}]', '013'),
  ('${PAY}', 'Pia', 'Pay', 'pay@test.local', '${BRANCH}', 'E4', 1500, 'N-PA', '[]', '014')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, name, branch_id, allowed_modules) VALUES (901, 'Branch HR', '${BRANCH}', '{hire}'), (902, 'Staff', null, '{dashboard}'), (903, 'Branch Payroll HR', '${BRANCH}', '{employees,payroll}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${HR}', 'hr@test.local', 901), ('${STAFF}', 'staff@test.local', 902), ('${PAY}', 'pay@test.local', 903)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${SID.hr}', '${HR}', 'h', now() + interval '1 hour'), ('${SID.staff}', '${STAFF}', 's', now() + interval '1 hour'), ('${SID.pay}', '${PAY}', 'p', now() + interval '1 hour')`);

const JOB_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const JOB_B = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
const CAND_A = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
const CAND_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
const UNASSIGNED = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3';
await prisma.app_roles.updateMany({ where: { id: 903 }, data: { is_admin: true, branch_id: null } });
await prisma.job_postings.createMany({ data: [{ id: JOB_A, title: 'Job A', branch_id: BRANCH }, { id: JOB_B, title: 'Job B', branch_id: OTHER_BRANCH }] });
await prisma.candidates.createMany({ data: [
  { id: CAND_A, full_name: 'Candidate A', job_posting_id: JOB_A, assigned_recruiter_id: HR, date_of_birth: new Date('2000-01-02'), expected_salary: 1234.50, resume_url: '/legacy.pdf', resume_name: 'Legacy resume' },
  { id: CAND_B, full_name: 'Candidate B', job_posting_id: JOB_B },
  { id: UNASSIGNED, full_name: 'Unassigned' },
] });
await prisma.candidate_applications.create({ data: { candidate_id: CAND_A, job_posting_id: JOB_B, stage: 'cv_received', outcome: 'in_progress' } });
const app = express();
app.use(corsSecurity);
app.use(express.json());
app.use('/recruitment', recruitmentRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}/recruitment`;
const tokens = {
  hr: await tokenService.signAccessToken({ id: HR, email: 'hr@test.local' }, SID.hr),
  staff: await tokenService.signAccessToken({ id: STAFF, email: 'staff@test.local' }, SID.staff),
  pay: await tokenService.signAccessToken({ id: PAY, email: 'pay@test.local' }, SID.pay),
};
async function call(method: string, path: string, token: string, body?: object, key?: string) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() as { data?: any } };
}
const byId = (rows: any[], id: string) => rows.find((row) => row.id === id) || {};

try {
  check('staff cannot list job postings', (await call('GET', '/jobs', tokens.staff)).status === 403);
  const branchJobs = await call('GET', '/jobs', tokens.hr);
  check('branch recruiter sees only own-branch jobs with branch projection', branchJobs.status === 200 && branchJobs.body.data.length === 1 && branchJobs.body.data[0].id === JOB_A && branchJobs.body.data[0].branches.id === BRANCH);
  check('global admin sees jobs across branches', (await call('GET', '/jobs', tokens.pay)).body.data.length === 2);
  check('foreign branch job query is refused', (await call('GET', `/jobs?branchId=${OTHER_BRANCH}`, tokens.hr)).status === 403);
  check('staff cannot list candidates', (await call('GET', '/candidates', tokens.staff)).status === 403);
  const list = await call('GET', '/candidates', tokens.hr);
  check('branch recruiter sees only candidates for own-branch jobs', list.status === 200 && list.body.data.length === 1 && list.body.data[0].id === CAND_A);
  const globalList = await call('GET', '/candidates', tokens.pay);
  check('global admin sees both branches and unassigned candidates', globalList.status === 200 && globalList.body.data.length === 3);
  check('foreign candidate detail is hidden', (await call('GET', `/candidates/${CAND_B}`, tokens.hr)).status === 404);
  check('foreign branch query is refused', (await call('GET', `/candidates?branchId=${OTHER_BRANCH}`, tokens.hr)).status === 403);
  const detail = await call('GET', `/candidates/${CAND_A}`, tokens.hr);
  check('candidate dates and money use client-compatible values', detail.body.data.date_of_birth === '2000-01-02' && detail.body.data.expected_salary === 1234.5);
  check('recruiter relation is projected', detail.body.data.assigned_recruiter.id === HR && !('basic_salary' in detail.body.data.assigned_recruiter));
  check('application list hides foreign candidate', (await call('GET', `/candidates/${CAND_B}/applications`, tokens.hr)).status === 404);
  check('candidate cannot be applied to a foreign branch job', (await call('POST', `/candidates/${CAND_A}/applications`, tokens.hr, { job_posting_id: JOB_B })).status === 403);
  const addedApplication = await call('POST', `/candidates/${CAND_A}/applications`, tokens.hr, { job_posting_id: JOB_A, source: 'Referral', notes: 'Second pipeline' });
  const repeatedApplication = await call('POST', `/candidates/${CAND_A}/applications`, tokens.hr, { job_posting_id: JOB_A, source: 'Referral', notes: 'Second pipeline' });
  const applicationList = await call('GET', `/candidates/${CAND_A}/applications`, tokens.hr);
  const globalApplicationList = await call('GET', `/candidates/${CAND_A}/applications`, tokens.pay);
  check('candidate applications hide foreign branch rows but remain visible globally', applicationList.body.data.length === 1 && globalApplicationList.body.data.length === 2);
  check('candidate application create is safely repeatable', addedApplication.status === 201 && repeatedApplication.status === 200 && applicationList.body.data[0].stage === 'cv_received' && applicationList.body.data[0].job_postings.id === JOB_A);
  check('fractional ratings rejected', (await call('PATCH', `/candidates/${CAND_A}/rating`, tokens.hr, { rating: 4.5 })).status === 400);
  check('rating endpoint cannot change candidate stage', (await call('PATCH', `/candidates/${CAND_A}/rating`, tokens.hr, { rating: 5, stage: 'hired' })).status === 400);
  check('cross-branch rating is refused', (await call('PATCH', `/candidates/${CAND_B}/rating`, tokens.hr, { rating: 5 })).status === 404);
  check('branch recruiter can rate own candidate', (await call('PATCH', `/candidates/${CAND_A}/rating`, tokens.hr, { rating: 5 })).body.data.rating === 5);
  const document = { name: 'Resume.pdf', url: '/files/resume.pdf', size: 10, type: 'application/pdf' };
  check('unsafe attachment URL is refused', (await call('POST', `/candidates/${CAND_A}/documents`, tokens.hr, { ...document, url: 'javascript:alert(1)' })).status === 400);
  check('foreign document attachment is refused', (await call('POST', `/candidates/${CAND_B}/documents`, tokens.hr, document)).status === 404);
  const uploads = await Promise.all([
    call('POST', `/candidates/${CAND_A}/documents`, tokens.hr, document),
    call('POST', `/candidates/${CAND_A}/documents`, tokens.hr, { ...document, url: '/files/second.pdf' }),
  ]);
  check('simultaneous document appends succeed', uploads.every((response) => response.status === 201));
  await call('POST', `/candidates/${CAND_A}/documents`, tokens.hr, document);
  const after = await call('GET', `/candidates/${CAND_A}`, tokens.hr);
  check('legacy resume and simultaneous uploads preserved without retry duplicates', after.body.data.documents.length === 3 && after.body.data.documents.some((doc: { url: string }) => doc.url === '/legacy.pdf'));
  check('cross-branch deletion refused', (await call('DELETE', `/candidates/${CAND_B}`, tokens.hr)).status === 404);
  check('own-branch candidate is soft-deleted', (await call('DELETE', `/candidates/${CAND_A}`, tokens.hr)).status === 200 && Boolean((await prisma.candidates.findUnique({ where: { id: CAND_A } }))?.deleted_at));
  check('deleted candidate disappears from reads', (await call('GET', `/candidates/${CAND_A}`, tokens.hr)).status === 404);
  check('candidate changes audited once per mutation', await prisma.audit_logs.count({ where: { entity_type: 'candidate', entity_id: CAND_A } }) === 4);
  const preflight = await fetch(`${baseUrl}/candidates`, { method: 'OPTIONS', headers: { Origin: process.env.FRONTEND_URL || 'http://localhost:3002', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type,idempotency-key' } });
  check('registration idempotency header allowed by CORS', preflight.status === 204 && Boolean(preflight.headers.get('access-control-allow-headers')?.toLowerCase().includes('idempotency-key')));
  const registration = { full_name: 'New candidate', email: 'new@test.local', job_posting_id: JOB_A, skills: ['Typing'] };
  const key = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
  check('create requires an idempotency key', (await call('POST', '/candidates', tokens.hr, registration)).status === 400);
  check('staff cannot register candidates', (await call('POST', '/candidates', tokens.staff, registration, key)).status === 403);
  check('branch recruiter cannot register for a foreign branch', (await call('POST', '/candidates', tokens.hr, { ...registration, job_posting_id: JOB_B }, key)).status === 403);
  check('create cannot forge a hired stage', (await call('POST', '/candidates', tokens.hr, { ...registration, stage: 'hired' }, key)).status === 400);
  const creations = await Promise.all([call('POST', '/candidates', tokens.hr, registration, key), call('POST', '/candidates', tokens.hr, registration, key)]);
  const newId = creations[0].body.data?.id;
  check('concurrent registration retries return one candidate', Boolean(newId) && creations.every((r) => [200,201].includes(r.status) && r.body.data?.id === newId));
  check('create writes one initial application and one audit record', await prisma.candidate_applications.count({ where: { candidate_id: newId } }) === 1 && await prisma.audit_logs.count({ where: { entity_type: 'candidate', entity_id: newId, action: 'created' } }) === 1);
  check('idempotency key rejects a changed payload', (await call('POST', '/candidates', tokens.hr, { ...registration, full_name: 'Different' }, key)).status === 409);
  check('profile rejects stage changes', (await call('PATCH', `/candidates/${newId}/profile`, tokens.hr, { stage: 'hired' })).status === 400);
  check('profile rejects job changes', (await call('PATCH', `/candidates/${newId}/profile`, tokens.hr, { job_posting_id: JOB_B })).status === 409);
  check('profile refuses foreign candidates', (await call('PATCH', `/candidates/${CAND_B}/profile`, tokens.hr, { full_name: 'Other' })).status === 404);
  await call('POST', `/candidates/${newId}/documents`, tokens.hr, document);
  const profile = await call('PATCH', `/candidates/${newId}/profile`, tokens.hr, { full_name: 'Updated candidate', phone: null, expected_salary: 1500 });
  check('profile update preserves documents and pipeline stage', profile.status === 200 && profile.body.data.full_name === 'Updated candidate' && profile.body.data.documents.length === 1 && profile.body.data.stage === 'cv_received' && profile.body.data.expected_salary === 1500);
  const jobInput = { title: 'Recruitment smoke job', department: 'People', branch_id: BRANCH, salary_min: 1000, salary_max: 2000, closing_date: '2026-12-31' };
  const jobKey = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';
  check('job creation rejects invalid salary range', (await call('POST', '/jobs', tokens.hr, { ...jobInput, salary_min: 2500 }, jobKey)).status === 400);
  const jobCreates = await Promise.all([call('POST', '/jobs', tokens.hr, jobInput, jobKey), call('POST', '/jobs', tokens.hr, jobInput, jobKey)]);
  const createdJobId = jobCreates[0].body.data?.id;
  check('concurrent job creation retries return one posting', Boolean(createdJobId) && jobCreates.every((r) => [200, 201].includes(r.status) && r.body.data?.id === createdJobId) && await prisma.job_postings.count({ where: { title: jobInput.title } }) === 1);
  check('job creation key rejects changed payload', (await call('POST', '/jobs', tokens.hr, { ...jobInput, title: 'Changed smoke job' }, jobKey)).status === 409);
  check('branch recruiter cannot create for a foreign branch', (await call('POST', '/jobs', tokens.hr, { ...jobInput, branch_id: OTHER_BRANCH }, 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2')).status === 403);
  check('job update rejects foreign branch move', (await call('PATCH', `/jobs/${createdJobId}`, tokens.hr, { branch_id: OTHER_BRANCH })).status === 403);
  check('job update validates and persists editable fields', (await call('PATCH', `/jobs/${createdJobId}`, tokens.hr, { title: 'Updated smoke job', salary_min: 1200 })).status === 200 && (await prisma.job_postings.findUnique({ where: { id: createdJobId } }))?.salary_min?.toString() === '1200');
  check('job status rejects unknown values', (await call('PATCH', `/jobs/${JOB_A}/status`, tokens.hr, { status: 'draft' })).status === 400);
  check('job status rejects foreign branch', (await call('PATCH', `/jobs/${JOB_B}/status`, tokens.hr, { status: 'closed' })).status === 403);
  const closedJob = await call('PATCH', `/jobs/${JOB_A}/status`, tokens.hr, { status: 'closed' });
  const reopenedJob = await call('PATCH', `/jobs/${JOB_A}/status`, tokens.hr, { status: 'active' });
  check('branch recruiter can close and reopen own-branch job', closedJob.body.data?.status === 'closed' && reopenedJob.body.data?.status === 'active');
  check('job delete soft-deletes and audits server actor', (await call('DELETE', `/jobs/${JOB_A}`, tokens.hr)).status === 200 && Boolean((await prisma.job_postings.findUnique({ where: { id: JOB_A } }))?.deleted_at) && await prisma.audit_logs.count({ where: { entity_type: 'job_posting', entity_id: JOB_A } }) === 3);
  await prisma.$executeRawUnsafe("ALTER TABLE public.candidate_applications ADD CONSTRAINT smoke_reject_application CHECK (source IS DISTINCT FROM 'fail_application')");
  const auditCount = await prisma.audit_logs.count();
  const failed = await call('POST', '/candidates', tokens.hr, { ...registration, email: 'rollback@test.local', source: 'fail_application' }, 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2');
  check('failed initial application rolls back candidate and audit', failed.status >= 400 && await prisma.candidates.count({ where: { email: 'rollback@test.local' } }) === 0 && await prisma.audit_logs.count() === auditCount);
} finally {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
}
process.exit(failures ? 1 : 0);
