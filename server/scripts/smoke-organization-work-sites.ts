/**
 * Run against a fresh, empty scratch database with SMOKE_DATABASE_URL,
 * SMOKE_ALLOW_SCHEMA_CHANGES=1 and the normal auth environment configured.
 * Creates only the tables needed for work-site reads and writes.
 * The caller must drop the scratch database afterward.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';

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
const sql = execFileSync(process.execPath, [fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url)), 'migrate', 'diff', '--from-empty', '--to-schema-datamodel', fileURLToPath(new URL('../prisma/schema.prisma', import.meta.url)), '--script'], { encoding: 'utf8' });
for (const name of ['branches', 'employees', 'work_locations', 'system_settings', 'app_roles', 'user_role_assignments', 'user_sessions', 'audit_logs']) {
  const statement = sql.match(new RegExp(`CREATE TABLE "${name}" \\([\\s\\S]*?\\n\\);`))?.[0];
  if (!statement) throw new Error(`Missing scratch table definition for ${name}`);
  await prisma.$executeRawUnsafe(statement);
}
await prisma.$executeRawUnsafe('CREATE UNIQUE INDEX system_settings_key_key ON public.system_settings(key)');
const { cacheService } = await import('../services/cache.service.js');
const branchA = randomUUID();
const branchB = randomUUID();
const deletedBranch = randomUUID();
const users = { global: randomUUID(), branch: randomUUID(), staff: randomUUID(), company: randomUUID() };
await prisma.branches.createMany({ data: [
  { id: branchA, name: 'Branch A', location: 'A' }, { id: branchB, name: 'Branch B', location: 'B' },
  { id: deletedBranch, name: 'Deleted', location: '', deleted_at: new Date() },
] });
await prisma.employees.createMany({ data: Object.entries(users).map(([key, userId]) => ({ id: userId, first_name: key, last_name: 'User', email: `${key}@test.local`, branch_id: key === 'company' ? null : branchA })) });
await prisma.app_roles.createMany({ data: [
  { id: 1n, name: 'Global', is_admin: true },
  { id: 2n, name: 'Branch', branch_id: branchA, allowed_modules: ['branches'] },
  { id: 3n, name: 'Company', allowed_modules: ['branches'] },
] });
for (const [key, roleId] of [['global', 1n], ['branch', 2n], ['company', 3n]] as const) {
  await prisma.user_role_assignments.create({ data: { user_id: users[key], email: `${key}@test.local`, role_id: roleId } });
}
const tokens: Record<string, string> = {};
for (const [key, userId] of Object.entries(users)) {
  const sid = randomUUID();
  await prisma.user_sessions.create({ data: { id: sid, user_id: userId, refresh_token_hash: randomUUID(), expires_at: new Date(Date.now() + 3600000) } });
  tokens[key] = await tokenService.signAccessToken({ id: userId, email: `${key}@test.local` }, sid);
}
const app = express();
app.use(express.json());
app.use('/organization', organizationRoutes);
app.use(errorHandler);
const listener = await new Promise<import('http').Server>((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const address = listener.address();
if (!address || typeof address === 'string') throw new Error('Could not determine test port');
const base = `http://127.0.0.1:${address.port}/organization/work-sites`;
let checks = 0;
function check(label: string, condition: unknown) { assert.ok(condition, label); checks++; console.log(`ok - ${label}`); }
type Site = { id: string; branch_id: string; name: string; work_start_time: string; late_grace_minutes: number; early_leave_grace_minutes: number; auto_checkout_time: string; is_auto_checkout_enabled: boolean; is_default: boolean };
type ResponseBody = { data: { id: string; ids: string[] } & Site[] };
async function call(method: string, path: string, actor = 'branch', body?: object, key: string | null = randomUUID()) {
  const response = await fetch(`${base}${path}`, { method, headers: { ...(actor ? { Authorization: `Bearer ${tokens[actor]}` } : {}), 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, body: await response.json() as ResponseBody };
}
const input = { branch_id: branchA, name: 'First site', late_grace_minutes: 0, early_leave_grace_minutes: 0, work_start_time: '07:30:00', auto_checkout_time: '19:00:00', is_auto_checkout_enabled: false };
try {
  check('work-site reads require authentication', (await call('GET', '', '')).status === 401);
  check('work-site reads require branches access', (await call('GET', '', 'staff')).status === 403);
  check('work-site writes require branches access', (await call('POST', '', 'staff', input)).status === 403);
  check('work-site writes require a UUID idempotency key', (await call('POST', '', 'branch', input, null)).status === 400);
  check('unknown write fields are rejected', (await call('POST', '', 'branch', { ...input, deleted_at: null })).status === 400);
  check('invalid work-site times are rejected', (await call('POST', '', 'branch', { ...input, work_start_time: '25:00:00' })).status === 400);
  check('invalid coordinates are rejected', (await call('POST', '', 'branch', { ...input, latitude: 100 })).status === 400);
  check('fractional grace periods are rejected', (await call('POST', '', 'branch', { ...input, late_grace_minutes: 0.5 })).status === 400);
  check('non-HTTP websites are rejected', (await call('POST', '', 'branch', { ...input, website: 'javascript:alert(1)' })).status === 400);
  check('foreign-branch creates are denied', (await call('POST', '', 'branch', { ...input, branch_id: branchB })).status === 403);
  check('mixed-branch copies are rejected before any write', (await call('POST', '', 'branch', { ...input, additional_branch_ids: [branchB] })).status === 403 && await prisma.work_locations.count() === 0);
  check('deleted-branch creates are rejected', (await call('POST', '', 'global', { ...input, branch_id: deletedBranch })).status === 404);
  const createKey = randomUUID();
  cacheService.set('ref:work_locations:all', ['stale']);
  const created = await Promise.all([call('POST', '', 'branch', input, createKey), call('POST', '', 'branch', input, createKey)]);
  const siteA = created[0].body.data.id;
  check('concurrent retries create one work site', created.every((result) => result.status === 201 && result.body.data.id === siteA) && await prisma.work_locations.count() === 1);
  check('work-site writes invalidate reference caches', cacheService.get('ref:work_locations:all') === null);
  check('concurrent create retries write one audit', await prisma.audit_logs.count() === 1);
  check('server derives the audited actor', (await prisma.audit_logs.findFirst())?.actor_name === 'branch@test.local');
  check('changed-payload idempotency reuse is rejected', (await call('POST', '', 'branch', { ...input, name: 'Changed' }, createKey)).status === 409);
  const listed = await call('GET', '');
  const first = listed.body.data[0];
  check('zero-minute grace periods are preserved', first.late_grace_minutes === 0 && first.early_leave_grace_minutes === 0);
  check('database time columns use HH:MM:SS', first.work_start_time === '07:30:00');
  check('auto-checkout settings round-trip', first.auto_checkout_time === '19:00:00' && first.is_auto_checkout_enabled === false);
  check('the first site is the branch default', first.is_default);
  const foreign = await call('POST', '', 'company', { ...input, branch_id: branchB, name: 'Foreign' });
  const siteB = foreign.body.data.id;
  check('company-wide module role can create in another branch', foreign.status === 201);
  check('branch reads exclude foreign sites', (await call('GET', '')).body.data.every((site) => site.branch_id === branchA));
  check('explicit foreign-branch reads are denied', (await call('GET', `?branchId=${branchB}`)).status === 403);
  check('foreign-branch updates are denied', (await call('PATCH', `/${siteB}`, 'branch', { name: 'Forbidden' })).status === 403);
  check('foreign-branch default changes are denied', (await call('PUT', `/${siteB}/default`)).status === 403);
  check('foreign-branch deletion is denied', (await call('DELETE', `/${siteB}`)).status === 403);
  const second = await call('POST', '', 'branch', { ...input, name: 'Second site' });
  const secondId = second.body.data.id;
  check('later sites are not implicitly defaults', !(await prisma.work_locations.findUniqueOrThrow({ where: { id: secondId } })).is_default);
  const defaultKey = randomUUID();
  check('branch default changes succeed', (await call('PUT', `/${secondId}/default`, 'branch', undefined, defaultKey)).status === 200);
  check('default change leaves exactly one default in its branch', await prisma.work_locations.count({ where: { branch_id: branchA, deleted_at: null, is_default: true } }) === 1 && !(await prisma.work_locations.findUniqueOrThrow({ where: { id: siteA } })).is_default);
  check('default changes preserve other branches', (await prisma.work_locations.findUniqueOrThrow({ where: { id: siteB } })).is_default);
  check('moving existing sites across branches is refused', (await call('PATCH', `/${siteA}`, 'global', { branch_id: branchB })).status === 409);
  const patchKey = randomUUID();
  check('site updates persist auto-checkout atomically', (await call('PATCH', `/${siteA}`, 'branch', { name: 'Updated', auto_checkout_time: '20:30:00', is_auto_checkout_enabled: true }, patchKey)).status === 200 && (await call('GET', '')).body.data.some((site) => site.id === siteA && site.name === 'Updated' && site.auto_checkout_time === '20:30:00' && site.is_auto_checkout_enabled));
  const patchCopiesKey = randomUUID();
  const patchPayload = { additional_branch_ids: [branchB] };
  const copies = await Promise.all([call('PATCH', `/${siteA}`, 'company', patchPayload, patchCopiesKey), call('PATCH', `/${siteA}`, 'company', patchPayload, patchCopiesKey)]);
  const copiedId = copies[0].body.data.ids[1];
  check('concurrent edit/copy retries create one copy', copies.every((result) => result.status === 200 && result.body.data.ids[1] === copiedId) && await prisma.work_locations.count({ where: { name: 'Updated' } }) === 2);
  check('branch copies retain auto-checkout settings', (await call('GET', `?branchId=${branchB}`, 'global')).body.data.some((site) => site.id === copiedId && site.auto_checkout_time === '20:30:00' && site.is_auto_checkout_enabled));
  const batchKey = randomUUID();
  const batch = { ...input, name: 'Multi-branch', additional_branch_ids: [branchB, branchB, branchA] };
  const batchResult = await call('POST', '', 'global', batch, batchKey);
  check('multi-branch creates deduplicate branch IDs', batchResult.status === 201 && batchResult.body.data.ids.length === 2);
  check('multi-branch create retry returns original IDs', JSON.stringify((await call('POST', '', 'global', batch, batchKey)).body.data.ids) === JSON.stringify(batchResult.body.data.ids));
  await prisma.$executeRawUnsafe(`ALTER TABLE public.work_locations ADD CONSTRAINT smoke_reject_copy CHECK (name <> 'Rollback copy' OR branch_id <> '${branchB}'::uuid) NOT VALID`);
  check('copy failure rejects the entire create request', (await call('POST', '', 'company', { ...input, name: 'Rollback copy', additional_branch_ids: [branchB] })).status === 500);
  check('copy failure rolls back previously created sites', await prisma.work_locations.count({ where: { name: 'Rollback copy' } }) === 0);
  await prisma.$executeRawUnsafe('ALTER TABLE public.work_locations DROP CONSTRAINT smoke_reject_copy');
  await prisma.$executeRawUnsafe("ALTER TABLE public.system_settings ADD CONSTRAINT smoke_reject_setting CHECK (value <> '19:19:19') NOT VALID");
  check('settings failure rejects the entire update', (await call('PATCH', `/${siteA}`, 'branch', { name: 'Never committed', auto_checkout_time: '19:19:19' })).status === 500);
  check('settings failure rolls back site changes', (await prisma.work_locations.findUniqueOrThrow({ where: { id: siteA } })).name === 'Updated');
  await prisma.$executeRawUnsafe('ALTER TABLE public.system_settings DROP CONSTRAINT smoke_reject_setting');
  await prisma.$executeRawUnsafe("ALTER TABLE public.audit_logs ADD CONSTRAINT smoke_reject_audit CHECK (module <> 'branches') NOT VALID");
  check('audit failure rejects default changes', (await call('PUT', `/${siteA}/default`)).status === 500);
  check('audit failure preserves the previous default', (await prisma.work_locations.findUniqueOrThrow({ where: { id: secondId } })).is_default);
  await prisma.$executeRawUnsafe('ALTER TABLE public.audit_logs DROP CONSTRAINT smoke_reject_audit');
  check('disabling a default clears its default flag', (await call('PATCH', `/${secondId}`, 'branch', { status: 'disabled' })).status === 200 && !(await prisma.work_locations.findUniqueOrThrow({ where: { id: secondId } })).is_default);
  check('disabled sites cannot become defaults', (await call('PUT', `/${secondId}/default`)).status === 409);
  check('older default retries do not undo later changes', (await call('PUT', `/${secondId}/default`, 'branch', undefined, defaultKey)).status === 200 && !(await prisma.work_locations.findUniqueOrThrow({ where: { id: secondId } })).is_default);
  check('empty updates are rejected', (await call('PATCH', `/${siteA}`, 'branch', {})).status === 400);
  const deleteKey = randomUUID();
  check('work-site deletion is soft', (await call('DELETE', `/${siteA}`, 'branch', undefined, deleteKey)).status === 200 && Boolean((await prisma.work_locations.findUniqueOrThrow({ where: { id: siteA } })).deleted_at));
  check('work-site delete retries succeed', (await call('DELETE', `/${siteA}`, 'branch', undefined, deleteKey)).status === 200);
  check('deleted sites are excluded from reads', !(await call('GET', '')).body.data.some((site) => site.id === siteA));
  check('deleted sites cannot be edited', (await call('PATCH', `/${siteA}`, 'branch', { name: 'Restore' })).status === 404);
  check('create retry cannot resurrect deleted sites', (await call('POST', '', 'branch', input, createKey)).status === 409);
  check('invalid branch filters are rejected', (await call('GET', '?branchId=invalid')).status === 400);
  await prisma.user_role_assignments.deleteMany({ where: { user_id: users.branch } });
  check('role revocation takes effect immediately', (await call('GET', '')).status === 403);
  console.log(`Passed ${checks} work-site checks`);
} finally {
  await new Promise<void>((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
}
