/**
 * Temporary HTTP smoke test for the job description template endpoints.
 * Requires SMOKE_DATABASE_URL / SMOKE_DIRECT_URL pointing at a scratch DB and SMOKE_ALLOW_SCHEMA_CHANGES=1.
 */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') {
  throw new Error('Set SMOKE_DATABASE_URL to an isolated scratch database and SMOKE_ALLOW_SCHEMA_CHANGES=1');
}
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DIRECT_URL || process.env.SMOKE_DATABASE_URL;

const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { recruitmentRoutes } = await import('../modules/recruitment/routes/recruitment.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../modules/auth/services/token.service.js');

const HR = '11111111-1111-4111-8111-111111111111';
const HR_SID = '55555555-5555-4555-8555-555555555551';
const STAFF = '22222222-2222-4222-8222-222222222222';
const STAFF_SID = '55555555-5555-4555-8555-555555555552';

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
await prisma.$executeRawUnsafe(`CREATE TABLE public.employees (id uuid PRIMARY KEY, first_name text, last_name text, display_name text, full_name text, email text, role text, branch_id uuid, status text NOT NULL DEFAULT 'active', deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.app_roles (id bigserial PRIMARY KEY, name text NOT NULL DEFAULT 'Staff', branch_id uuid, is_admin boolean NOT NULL DEFAULT false, allowed_modules text[] NOT NULL DEFAULT '{}')`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_role_assignments (id bigserial PRIMARY KEY, user_id uuid, email text NOT NULL, role_id bigint REFERENCES public.app_roles(id), deleted_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_sessions (id uuid PRIMARY KEY, user_id uuid NOT NULL, refresh_token_hash varchar(128) NOT NULL, user_agent text, ip text, expires_at timestamptz NOT NULL, revoked_at timestamptz, rotated_at timestamptz, created_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.branches (id uuid PRIMARY KEY, name text NOT NULL)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.job_description_templates (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, department text NOT NULL, business_unit text, branch_id uuid REFERENCES public.branches(id), job_summary text NOT NULL, responsibilities text NOT NULL, requirements text NOT NULL, qualifications text NOT NULL, reporting_line text, version integer NOT NULL DEFAULT 1, created_by_name text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE (title, department))`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.hiring_requests (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), jd_template_id uuid REFERENCES public.job_description_templates(id))`);

await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email) VALUES ('${HR}', 'Hana', 'Recruiter', 'hr@test.local'), ('${STAFF}', 'Sam', 'Staff', 'staff@test.local')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, allowed_modules) VALUES (1, '{hire}'), (2, '{dashboard}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${HR}', 'hr@test.local', 1), ('${STAFF}', 'staff@test.local', 2)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${HR_SID}', '${HR}', 'smoke1', now() + interval '1 hour'), ('${STAFF_SID}', '${STAFF}', 'smoke2', now() + interval '1 hour')`);

const app = express();
app.use(express.json());
app.use('/recruitment', recruitmentRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}/recruitment`;

const hrToken = await tokenService.signAccessToken({ id: HR, email: 'hr@test.local' }, HR_SID);
const staffToken = await tokenService.signAccessToken({ id: STAFF, email: 'staff@test.local' }, STAFF_SID);

interface SmokeBody { data?: { id?: string; title?: string; created_by_name?: string; version?: number } & Array<{ id: string }>; message?: string }
async function call(method: string, path: string, body?: object, token = hrToken) {
  const res = await fetch(`${baseUrl}${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() as SmokeBody };
}
const template = { title: 'Payroll Officer', department: 'Finance', business_unit: null, job_summary: 'Runs payroll', responsibilities: 'Pay', requirements: 'Excel', qualifications: 'Degree', reporting_line: null };

const unauth = await call('GET', '/jd-templates', undefined, 'x');
check('unauthenticated list rejected', unauth.status === 401);
const invalid = await call('POST', '/jd-templates', { ...template, title: '' }, staffToken);
check('empty title rejected with 400', invalid.status === 400, invalid.body);
const unknownField = await call('POST', '/jd-templates', { ...template, created_by_name: 'Super Admin' }, staffToken);
check('client-supplied creator name rejected', unknownField.status === 400, unknownField.body);

const created = await call('POST', '/jd-templates', template, staffToken);
const id = created.body.data?.id || '';
check('staff can save a template from the hiring form', created.status === 201 && Boolean(id), created.body);
check('creator name comes from the signed-in employee', created.body.data?.created_by_name === 'Sam Staff', created.body);
const duplicate = await call('POST', '/jd-templates', template, staffToken);
check('duplicate title and department rejected with 409', duplicate.status === 409, duplicate.body);

const staffList = await call('GET', '/jd-templates', undefined, staffToken);
check('staff can list templates', staffList.status === 200 && staffList.body.data?.length === 1, staffList.body);

const staffEdit = await call('PATCH', `/jd-templates/${id}`, { ...template, job_summary: 'Changed' }, staffToken);
check('staff without hire access cannot edit', staffEdit.status === 403, staffEdit.body);
const staffDelete = await call('DELETE', `/jd-templates/${id}`, undefined, staffToken);
check('staff without hire access cannot delete', staffDelete.status === 403, staffDelete.body);

const hrEdit = await call('PATCH', `/jd-templates/${id}`, { ...template, job_summary: 'Runs monthly payroll' });
check('hire module user can edit', hrEdit.status === 200 && hrEdit.body.data?.version === 1, hrEdit.body);
const missing = await call('PATCH', `/jd-templates/${crypto.randomUUID()}`, template);
check('editing a missing template returns 404', missing.status === 404, missing.body);
const badId = await call('DELETE', '/jd-templates/not-a-uuid');
check('invalid template ID rejected with 400', badId.status === 400, badId.body);

await prisma.$executeRawUnsafe(`INSERT INTO public.hiring_requests (jd_template_id) VALUES ('${id}')`);
const inUse = await call('DELETE', `/jd-templates/${id}`);
check('template used by a hiring request cannot be deleted', inUse.status === 409, inUse.body);
await prisma.$executeRawUnsafe(`DELETE FROM public.hiring_requests`);
const deleted = await call('DELETE', `/jd-templates/${id}`);
check('hire module user can delete an unused template', deleted.status === 200, deleted.body);
const afterDelete = await call('GET', '/jd-templates');
check('deleted template no longer listed', afterDelete.body.data?.length === 0, afterDelete.body);

await prisma.$disconnect();
server.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
