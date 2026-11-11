/** Run only against a new, isolated scratch database. */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') {
  throw new Error('Set SMOKE_DATABASE_URL to an isolated scratch database and SMOKE_ALLOW_SCHEMA_CHANGES=1');
}
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DIRECT_URL || process.env.SMOKE_DATABASE_URL;

const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { storageEmployeeAccess } = await import('../modules/documents-storage/guards/storage-employee-access.middleware.js');
const { storageRoutes } = await import('../modules/documents-storage/index.js');
const { authenticate } = await import('../shared/middleware/auth.middleware.js');
const { validate } = await import('../middleware/validation.middleware.js');
const { StorageKeySchema } = await import('../modules/documents-storage/validators/storage.validator.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../modules/auth/services/token.service.js');

const counts = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`;
if (Number(counts[0].count) !== 0) throw new Error('Smoke test requires an empty scratch database');
await prisma.$executeRawUnsafe(`CREATE TABLE public.employees (id uuid PRIMARY KEY, email text, role text, branch_id uuid, candidate_id uuid, deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.job_postings (id uuid PRIMARY KEY, branch_id uuid)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.candidates (id uuid PRIMARY KEY, job_posting_id uuid, deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.employment_contracts (id text PRIMARY KEY, candidate_id uuid, branch_id uuid, deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.onboarding_requests (id uuid PRIMARY KEY, employee_id uuid NOT NULL REFERENCES public.employees(id), deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.app_roles (id bigserial PRIMARY KEY, branch_id uuid, is_admin boolean NOT NULL DEFAULT false, allowed_modules text[] NOT NULL DEFAULT '{}')`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.working_outside (id uuid PRIMARY KEY, employee_id uuid NOT NULL REFERENCES public.employees(id), assigned_by uuid NOT NULL REFERENCES public.employees(id), deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_role_assignments (id bigserial PRIMARY KEY, user_id uuid, email text NOT NULL, role_id bigint REFERENCES public.app_roles(id), deleted_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_sessions (id uuid PRIMARY KEY, user_id uuid NOT NULL, refresh_token_hash varchar(128) NOT NULL, expires_at timestamptz NOT NULL, revoked_at timestamptz)`);

const staff = '11111111-1111-4111-8111-111111111111';
const hr = '22222222-2222-4222-8222-222222222222';
const other = '33333333-3333-4333-8333-333333333333';
const branch = '44444444-4444-4444-8444-444444444444';
const otherBranch = '55555555-5555-4555-8555-555555555555';
const staffSession = '66666666-6666-4666-8666-666666666666';
const hrSession = '77777777-7777-4777-8777-777777777777';
const candidate = '99999999-9999-4999-8999-999999999999';
const otherCandidate = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const job = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const otherJob = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const outsideRecord = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const otherOutsideRecord = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const onboarding = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const otherOnboarding = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id,email,role,branch_id) VALUES ('${staff}','staff@test.local','STAFF','${branch}'), ('${hr}','hr@test.local','STAFF','${branch}'), ('${other}','other@test.local','STAFF','${otherBranch}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id,branch_id,allowed_modules) VALUES (1,'${branch}','{employees,hire,onboarding,working-outside}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.working_outside (id,employee_id,assigned_by) VALUES ('${outsideRecord}','${staff}','${hr}'), ('${otherOutsideRecord}','${other}','${staff}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.onboarding_requests (id,employee_id) VALUES ('${onboarding}','${staff}'), ('${otherOnboarding}','${other}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.job_postings (id,branch_id) VALUES ('${job}','${branch}'), ('${otherJob}','${otherBranch}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.candidates (id,job_posting_id) VALUES ('${candidate}','${job}'), ('${otherCandidate}','${otherJob}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employment_contracts (id,candidate_id,branch_id) VALUES ('contract-a','${candidate}','${branch}'), ('contract-b','${otherCandidate}','${otherBranch}')`);
await prisma.$executeRawUnsafe(`UPDATE public.employees SET candidate_id = '${candidate}' WHERE id = '${staff}'`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id,email,role_id) VALUES ('${hr}','hr@test.local',1)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id,user_id,refresh_token_hash,expires_at) VALUES ('${staffSession}','${staff}','s',now() + interval '1 hour'), ('${hrSession}','${hr}','h',now() + interval '1 hour')`);

const app = express();
app.use(express.json());
app.post('/check', authenticate, validate(StorageKeySchema), storageEmployeeAccess, (_req, res) => res.json({ success: true }));
app.use('/storage', storageRoutes);
app.use(errorHandler);
const listener = await new Promise<import('http').Server>((resolve) => {
  const server = app.listen(0, '127.0.0.1', () => resolve(server));
});
const address = listener.address();
if (!address || typeof address === 'string') throw new Error('Could not determine test port');
const port = address.port;
const staffToken = await tokenService.signAccessToken({ id: staff, email: 'staff@test.local' }, staffSession);
const hrToken = await tokenService.signAccessToken({ id: hr, email: 'hr@test.local' }, hrSession);
let failures = 0;
async function check(label: string, token: string, key: string, expected: number) {
  const response = await fetch(`http://127.0.0.1:${port}/check`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) });
  if (response.status !== expected) { failures++; console.error(`FAIL - ${label}: ${response.status}, expected ${expected}`); }
  else console.log(`ok - ${label}`);
}
try {
  await check('employee can access own object', staffToken, `employees/${staff}/documents/identity.pdf`, 200);
  await check('employee cannot access a colleague object', staffToken, `employees/${hr}/documents/identity.pdf`, 403);
  await check('HR can access same-branch object', hrToken, `employees/${staff}/documents/identity.pdf`, 200);
  await check('HR cannot access another branch object', hrToken, `employees/${other}/documents/identity.pdf`, 403);
  await check('unknown employee is rejected', hrToken, 'employees/88888888-8888-4888-8888-888888888888/documents/a', 404);
  await check('path traversal is rejected', hrToken, `employees/${staff}/../other`, 400);
  for (const route of ['upload-url', 'download-url', 'delete']) {
    const response = await fetch(`http://127.0.0.1:${port}/storage/${route}`, {
      method: 'POST', headers: { Authorization: `Bearer ${staffToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: `employees/${hr}/documents/identity.pdf` }),
    });
    if (response.status !== 403) { failures++; console.error(`FAIL - ${route} must reject colleague object: ${response.status}`); }
    else console.log(`ok - ${route} rejects colleague object`);
  }
  for (const folder of ['documents', 'evidence/interview', 'hiring-info']) {
    for (const [label, candidateId, expected] of [['same branch', candidate, 200], ['other branch', otherCandidate, 403]] as const) {
      const response = await fetch(`http://127.0.0.1:${port}/storage/upload-url`, {
        method: 'POST', headers: { Authorization: `Bearer ${hrToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: `candidates/${candidateId}/${folder}/file.pdf` }),
      });
      if (response.status !== expected) { failures++; console.error(`FAIL - ${folder}: ${label} upload returned ${response.status}`); }
      else console.log(`ok - ${folder}: ${label} upload`);
    }
  }
  for (const folder of ['resumes', 'nssf-attachments']) {
    for (const [label, owner, expected] of [['own', staff, 200], ['another employee', hr, 403]] as const) {
      const response = await fetch(`http://127.0.0.1:${port}/storage/upload-url`, {
        method: 'POST', headers: { Authorization: `Bearer ${staffToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: `employees/${owner}/${folder}/file.pdf` }),
      });
      if (response.status !== expected) { failures++; console.error(`FAIL - ${folder}: ${label} upload returned ${response.status}`); }
      else console.log(`ok - ${folder}: ${label} upload`);
    }
  }
  for (const route of ['upload-url', 'delete']) {
    for (const key of [`avatars/${hr}/photo.jpg`, 'avatars/photo.jpg']) {
      const response = await fetch(`http://127.0.0.1:${port}/storage/${route}`, {
        method: 'POST', headers: { Authorization: `Bearer ${staffToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ key }),
      });
      if (response.status !== 403) { failures++; console.error(`FAIL - ${route} must reject avatar ${key}: ${response.status}`); }
      else console.log(`ok - ${route} rejects another or malformed avatar owner`);
    }
  }
  const ownAvatarUpload = await fetch(`http://127.0.0.1:${port}/storage/upload-url`, {
    method: 'POST', headers: { Authorization: `Bearer ${staffToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: `avatars/${staff}/photo.jpg`, contentType: 'image/jpeg' }),
  });
  if (ownAvatarUpload.status !== 200) { failures++; console.error(`FAIL - own avatar upload: ${ownAvatarUpload.status}`); }
  else console.log('ok - account may upload its own avatar');
  for (const [label, route, token, key, expected] of [
    ['employee can upload own working-outside media', 'upload-url', staffToken, `outside-work/${outsideRecord}/in/a.jpg`, 200],
    ['working-outside creator can read assigned record media', 'download-url', staffToken, `outside-work/${otherOutsideRecord}/in/a.jpg`, 200],
    ['creator cannot overwrite another employee media', 'upload-url', staffToken, `outside-work/${otherOutsideRecord}/in/a.jpg`, 403],
    ['creator cannot delete another employee media', 'delete', staffToken, `outside-work/${otherOutsideRecord}/in/a.jpg`, 403],
    ['working-outside manager can read same-branch media', 'download-url', hrToken, `outside-work/${outsideRecord}/in/a.jpg`, 200],
    ['working-outside manager cannot read another branch media', 'download-url', hrToken, `outside-work/${otherOutsideRecord}/in/a.jpg`, 403],
    ['invalid working-outside key is rejected', 'upload-url', staffToken, 'outside-work/not-a-record/in/a.jpg', 400],
    ['unknown working-outside record is rejected', 'download-url', staffToken, 'outside-work/88888888-8888-4888-8888-888888888888/in/a.jpg', 404],
  ] as const) {
    const response = await fetch(`http://127.0.0.1:${port}/storage/${route}`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ key }),
    });
    if (response.status !== expected) { failures++; console.error(`FAIL - ${label}: ${response.status}, expected ${expected}`); }
    else console.log(`ok - ${label}`);
  }
  for (const [label, route, token, key, expected] of [
    ['employee can read own signed contract', 'download-url', staffToken, 'contracts/contract-a/signed/file.pdf', 200],
    ['employee cannot overwrite own contract', 'upload-url', staffToken, 'contracts/contract-a/signed/file.pdf', 403],
    ['HR can upload a same-branch contract', 'upload-url', hrToken, 'contracts/contract-a/signed/file.pdf', 200],
    ['HR cannot read a cross-branch contract', 'download-url', hrToken, 'contracts/contract-b/signed/file.pdf', 403],
    ['HR cannot delete a cross-branch contract', 'delete', hrToken, 'contracts/contract-b/signed/file.pdf', 403],
    ['local-only contract is rejected', 'upload-url', hrToken, 'contracts/missing/signed/file.pdf', 404],
    ['invalid contract key is rejected', 'upload-url', hrToken, 'contracts/contract-a/file.pdf', 400],
  ] as const) {
    const response = await fetch(`http://127.0.0.1:${port}/storage/${route}`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ key }),
    });
    if (response.status !== expected) { failures++; console.error(`FAIL - ${label}: ${response.status}, expected ${expected}`); }
    else console.log(`ok - ${label}`);
  }
  for (const [label, route, token, key, expected] of [
    ['employee can upload own onboarding document', 'upload-url', staffToken, `onboarding-documents/${onboarding}/file.pdf`, 200],
    ['HR can read own-branch onboarding document', 'download-url', hrToken, `onboarding-documents/${onboarding}/file.pdf`, 200],
    ['HR cannot read another-branch onboarding document', 'download-url', hrToken, `onboarding-documents/${otherOnboarding}/file.pdf`, 403],
    ['employee cannot delete another onboarding document', 'delete', staffToken, `onboarding-documents/${otherOnboarding}/file.pdf`, 403],
    ['missing onboarding request is rejected', 'upload-url', hrToken, 'onboarding-documents/88888888-8888-4888-8888-888888888888/file.pdf', 404],
  ] as const) {
    const response = await fetch(`http://127.0.0.1:${port}/storage/${route}`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ key }),
    });
    if (response.status !== expected) { failures++; console.error(`FAIL - ${label}: ${response.status}, expected ${expected}`); }
    else console.log(`ok - ${label}`);
  }
  for (const route of ['upload-url', 'download-url', 'delete']) {
    const response = await fetch(`http://127.0.0.1:${port}/storage/${route}`, {
      method: 'POST', headers: { Authorization: `Bearer ${hrToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: `candidates/${otherCandidate}/portal/id/file.pdf` }),
    });
    if (response.status !== 403) { failures++; console.error(`FAIL - ${route} must reject another branch candidate: ${response.status}`); }
    else console.log(`ok - ${route} rejects another branch candidate`);
  }
  for (const [label, token, key, expected] of [
    ['employee can access own candidate portal', staffToken, `candidates/${candidate}/portal/id/file.pdf`, 200],
    ['employee cannot access another candidate CV', staffToken, `resumes/${otherCandidate}/file.pdf`, 403],
    ['HR can access same-branch candidate CV', hrToken, `resumes/${candidate}/file.pdf`, 200],
    ['missing candidate is rejected', hrToken, 'resumes/88888888-8888-4888-8888-888888888888/a.pdf', 404],
  ] as const) {
    const response = await fetch(`http://127.0.0.1:${port}/storage/download-url`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ key }),
    });
    if (response.status !== expected) { failures++; console.error(`FAIL - ${label}: ${response.status}, expected ${expected}`); }
    else console.log(`ok - ${label}`);
  }
} finally {
  await new Promise<void>((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
}
if (failures) process.exitCode = 1;
