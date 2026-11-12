import { randomUUID } from 'node:crypto';

/** Run only against a fresh isolated scratch database. */
if (!process.env.SMOKE_DATABASE_URL || process.env.SMOKE_ALLOW_SCHEMA_CHANGES !== '1') throw new Error('An isolated scratch database is required');
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL;
process.env.DIRECT_URL = process.env.SMOKE_DATABASE_URL;
const { prisma } = await import('../config/database.js');
const express = (await import('express')).default;
const { organizationRoutes } = await import('../modules/organization/routes/organization.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../modules/auth/services/token.service.js');
const counts = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`;
if (Number(counts[0].count)) throw new Error('Scratch database must have no public tables');
await prisma.$executeRawUnsafe(`CREATE TABLE public.employees (id uuid PRIMARY KEY, email text, role text, first_name text NOT NULL DEFAULT 'Smoke', last_name text NOT NULL DEFAULT 'User', department text, avatar_url text, branch_id uuid, deleted_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.app_roles (id bigserial PRIMARY KEY, branch_id uuid, is_admin boolean NOT NULL DEFAULT false, allowed_modules text[] NOT NULL DEFAULT '{}')`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_role_assignments (id bigserial PRIMARY KEY, user_id uuid, email text NOT NULL, role_id bigint REFERENCES public.app_roles(id), deleted_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now())`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.user_sessions (id uuid PRIMARY KEY, user_id uuid NOT NULL, refresh_token_hash varchar(128) NOT NULL, expires_at timestamptz NOT NULL, revoked_at timestamptz)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.audit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), module text NOT NULL, action text NOT NULL, entity_type text, entity_id uuid, actor_name text, actor_role text, description text, metadata jsonb DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), branch_id uuid)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.unity_apps (id bigserial PRIMARY KEY, name text NOT NULL, description text, category text, icon text, color text, integration_url text, docs_url text, status text NOT NULL DEFAULT 'active', version text, vendor text, monthly_cost numeric(10,2), created_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz, deleted_by text)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.app_access (id bigserial PRIMARY KEY, app_id bigint NOT NULL REFERENCES public.unity_apps(id), employee_id uuid NOT NULL REFERENCES public.employees(id), access_level text DEFAULT 'user', granted_at timestamptz NOT NULL DEFAULT now(), granted_by text, is_active boolean NOT NULL DEFAULT true)`);
await prisma.$executeRawUnsafe(`CREATE TABLE public.app_usage_logs (id bigserial PRIMARY KEY, app_id bigint NOT NULL REFERENCES public.unity_apps(id), employee_id uuid REFERENCES public.employees(id), action text, duration_minutes integer, logged_at timestamptz NOT NULL DEFAULT now())`);
const global = '11111111-1111-4111-8111-111111111111';
const branchUser = '22222222-2222-4222-8222-222222222222';
const staff = '33333333-3333-4333-8333-333333333333';
const branch = '44444444-4444-4444-8444-444444444444';
const globalSession = '55555555-5555-4555-8555-555555555551';
const branchSession = '55555555-5555-4555-8555-555555555552';
const staffSession = '55555555-5555-4555-8555-555555555553';
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id,email,role,branch_id) VALUES ('${global}','global@test.local','STAFF','${branch}'), ('${branchUser}','branch@test.local','STAFF','${branch}'), ('${staff}','staff@test.local','STAFF','${branch}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id,branch_id,allowed_modules) VALUES (1,null,'{branches,unity-apps}'), (2,'${branch}','{branches,unity-apps}')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id,email,role_id) VALUES ('${global}','global@test.local',1), ('${branchUser}','branch@test.local',2)`);
await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id,user_id,refresh_token_hash,expires_at) VALUES ('${globalSession}','${global}','g',now()+interval '1 hour'), ('${branchSession}','${branchUser}','b',now()+interval '1 hour'), ('${staffSession}','${staff}','s',now()+interval '1 hour')`);
const app = express();
app.use(express.json());
app.use('/organization', organizationRoutes);
app.use(errorHandler);
const listener = await new Promise<import('http').Server>((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const address = listener.address();
if (!address || typeof address === 'string') throw new Error('Could not determine test port');
const base = `http://127.0.0.1:${address.port}/organization/divisions`;
const tokens = {
  global: await tokenService.signAccessToken({ id: global, email: 'global@test.local' }, globalSession),
  branch: await tokenService.signAccessToken({ id: branchUser, email: 'branch@test.local' }, branchSession),
  staff: await tokenService.signAccessToken({ id: staff, email: 'staff@test.local' }, staffSession),
};
let failures = 0;
function check(label: string, ok: boolean) { if (ok) console.log(`ok - ${label}`); else { failures++; console.error(`FAIL - ${label}`); } }
try {
  await prisma.app_roles.updateMany({ where: { id: 1 }, data: { is_admin: true } });
  const outsider = '99999999-9999-4999-8999-999999999999';
  await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id,first_name,last_name,email,branch_id) VALUES ('${outsider}','Other','Branch','other@test.local','88888888-8888-4888-8888-888888888888')`);
  await prisma.$executeRawUnsafe(`INSERT INTO public.unity_apps (id,name,monthly_cost,deleted_at) VALUES (1,'Visible',12.50,null),(2,'Deleted',20,now())`);
  await prisma.$executeRawUnsafe(`INSERT INTO public.app_access (app_id,employee_id,is_active) VALUES (1,'${branchUser}',true),(1,'${outsider}',true),(2,'${branchUser}',true),(1,'${branchUser}',false)`);
  await prisma.$executeRawUnsafe(`INSERT INTO public.app_usage_logs (app_id,employee_id) VALUES (1,'${branchUser}'),(1,'${outsider}'),(1,null),(2,'${branchUser}')`);
  async function unity(token: string) {
    const response = await fetch(base.replace('/divisions','/unity-apps'), { headers: { Authorization: `Bearer ${token}` } });
    return { status: response.status, body: await response.json() as { data: { apps: Array<{ id: number; monthly_cost: number }>; accesses: Array<{ employee_id: string; employees: Record<string, unknown> }>; usageLogs: Array<{ employee_id: string | null }> } } };
  }
  check('staff without Unity module cannot read app activity', (await unity(tokens.staff)).status === 403);
  const companyUnity = await unity(tokens.global);
  check('Unity list excludes deleted apps and serializes bigint and decimal fields', companyUnity.status === 200 && companyUnity.body.data.apps.length === 1 && companyUnity.body.data.apps[0].id === 1 && companyUnity.body.data.apps[0].monthly_cost === 12.5);
  check('global Unity admin sees all active accesses and visible logs', companyUnity.body.data.accesses.length === 2 && companyUnity.body.data.usageLogs.length === 3);
  const branchUnity = await unity(tokens.branch);
  check('branch Unity role sees only own-branch accesses', branchUnity.status === 200 && branchUnity.body.data.accesses.length === 1 && branchUnity.body.data.accesses[0].employee_id === branchUser);
  check('branch Unity role cannot see other-branch or unattributed activity', branchUnity.body.data.usageLogs.length === 1 && branchUnity.body.data.usageLogs[0].employee_id === branchUser);
  check('Unity employee details contain no email or phone fields', branchUnity.body.data.accesses.every((row) => !('email' in row.employees) && !('phone' in row.employees)));
  const unityBase = base.replace('/divisions', '/unity-apps');
  async function mutateUnity(method: string, path: string, token: string, body?: object, key: string | null = randomUUID()) {
    const response = await fetch(`${unityBase}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, body: await response.json() };
  }
  const grant = { employee_ids: [staff], access_level: 'viewer' };
  check('Unity grant requires authentication', (await mutateUnity('PUT', '/1/access', '', grant)).status === 401);
  check('Unity grant requires module access', (await mutateUnity('PUT', '/1/access', tokens.staff, grant)).status === 403);
  check('Unity grant requires an idempotency key', (await mutateUnity('PUT', '/1/access', tokens.branch, grant, null)).status === 400);
  check('Unity rejects a forged actor', (await mutateUnity('PUT', '/1/access', tokens.branch, { ...grant, granted_by: 'forged' })).status === 400);
  check('Unity rejects unknown access levels', (await mutateUnity('PUT', '/1/access', tokens.branch, { ...grant, access_level: 'root' })).status === 400);
  check('Unity rejects unsafe numeric IDs', (await mutateUnity('PUT', '/9007199254740992/access', tokens.branch, grant)).status === 400);
  check('Unity rejects grants to deleted apps', (await mutateUnity('PUT', '/2/access', tokens.branch, grant)).status === 404);
  check('Unity rejects mixed-branch bulk grants atomically', (await mutateUnity('PUT', '/1/access', tokens.branch, { ...grant, employee_ids: [staff, outsider] })).status === 403 && await prisma.app_access.count({ where: { employee_id: staff } }) === 0);
  const grantKey = randomUUID();
  const concurrent = await Promise.all([mutateUnity('PUT', '/1/access', tokens.branch, grant, grantKey), mutateUnity('PUT', '/1/access', tokens.branch, grant, grantKey)]);
  check('concurrent Unity retries succeed and create one grant', concurrent.every((row) => row.status === 200) && await prisma.app_access.count({ where: { employee_id: staff, is_active: true } }) === 1);
  check('Unity grant actor comes from authenticated account', (await prisma.app_access.findFirst({ where: { employee_id: staff, is_active: true } }))?.granted_by === 'branch@test.local');
  check('Unity refuses changed-payload key reuse', (await mutateUnity('PUT', '/1/access', tokens.branch, { ...grant, access_level: 'admin' }, grantKey)).status === 409);
  check('Unity refuses silent access-level changes', (await mutateUnity('PUT', '/1/access', tokens.branch, { ...grant, access_level: 'admin' })).status === 409);
  check('a different grant key does not duplicate active access', (await mutateUnity('PUT', '/1/access', tokens.branch, grant)).status === 200 && await prisma.app_access.count({ where: { employee_id: staff, is_active: true } }) === 1);
  const granted = await prisma.app_access.findFirstOrThrow({ where: { employee_id: staff, is_active: true } });
  const foreignAccess = await prisma.app_access.findFirstOrThrow({ where: { employee_id: outsider, is_active: true } });
  check('Unity cannot revoke foreign-branch access', (await mutateUnity('DELETE', `/1/access/${foreignAccess.id}`, tokens.branch)).status === 404);
  await prisma.unity_apps.create({ data: { id: 3n, name: 'Other App' } });
  check('Unity cannot revoke another app access by ID', (await mutateUnity('DELETE', `/3/access/${granted.id}`, tokens.global)).status === 404);
  check('Unity revoke requires module access', (await mutateUnity('DELETE', `/1/access/${granted.id}`, tokens.staff)).status === 403);
  const revokeKey = randomUUID();
  check('Unity branch role can revoke access', (await mutateUnity('DELETE', `/1/access/${granted.id}`, tokens.branch, undefined, revokeKey)).status === 200 && await prisma.app_access.count({ where: { employee_id: staff, is_active: true } }) === 0);
  check('Unity revoke retry succeeds', (await mutateUnity('DELETE', `/1/access/${granted.id}`, tokens.branch, undefined, revokeKey)).status === 200);
  check('late grant retry cannot reactivate revoked access', (await mutateUnity('PUT', '/1/access', tokens.branch, grant, grantKey)).status === 200 && await prisma.app_access.count({ where: { employee_id: staff, is_active: true } }) === 0);
  check('fresh Unity grant reactivates with a new row', (await mutateUnity('PUT', '/1/access', tokens.branch, grant)).status === 200 && await prisma.app_access.count({ where: { employee_id: staff, is_active: true } }) === 1);
  check('late revoke retry does not revoke a subsequent fresh grant', (await mutateUnity('DELETE', `/1/access/${granted.id}`, tokens.branch, undefined, revokeKey)).status === 200 && await prisma.app_access.count({ where: { employee_id: staff, is_active: true } }) === 1);
  // Historical duplicate grants must all be revoked together.
  await prisma.app_access.create({ data: { app_id: 1n, employee_id: staff } });
  check('Unity revokes legacy duplicate active grants', (await mutateUnity('DELETE', `/1/access/${granted.id}`, tokens.branch)).status === 200 && await prisma.app_access.count({ where: { employee_id: staff, is_active: true } }) === 0);
  const deletedEmployee = randomUUID();
  await prisma.$executeRaw`INSERT INTO public.employees (id,deleted_at) VALUES (${deletedEmployee}::uuid,now())`;
  check('Unity cannot grant to deleted employees', (await mutateUnity('PUT', '/1/access', tokens.global, { ...grant, employee_ids: [deletedEmployee] })).status === 403);
  await prisma.$executeRawUnsafe(`ALTER TABLE public.audit_logs ADD CONSTRAINT smoke_reject_unity_audit CHECK (module <> 'unity-apps') NOT VALID`);
  const rollbackKey = randomUUID();
  check('Unity grant fails when its audit cannot persist', (await mutateUnity('PUT', '/1/access', tokens.branch, grant, rollbackKey)).status === 500);
  check('Unity audit failure rolls back the grant', await prisma.app_access.count({ where: { employee_id: staff, is_active: true } }) === 0);
  await prisma.$executeRawUnsafe(`ALTER TABLE public.audit_logs DROP CONSTRAINT smoke_reject_unity_audit`);
  check('Unity can retry after a rolled-back audit failure', (await mutateUnity('PUT', '/1/access', tokens.branch, grant, rollbackKey)).status === 200);
  const receipts = await prisma.audit_logs.findMany({ where: { module: 'unity-apps' } });
  check('Unity mutations write server audits', receipts.length > 0 && receipts.every((row) => row.actor_name === 'branch@test.local'));
} finally {
  await new Promise<void>((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
}
if (failures) process.exitCode = 1;
