/**
 * Temporary HTTP smoke test for /settings/system (secret masking, write access) and the
 * company-settings guard on /settings (SMTP, cache, Redis config).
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
const { systemSettingsRoutes } = await import('../routes/system/system-settings.routes.js');
const { settingsRoutes } = await import('../routes/system/settings.routes.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { tokenService } = await import('../services/token.service.js');

const ADMIN = '11111111-1111-4111-8111-111111111111';
const COMPANY = '22222222-2222-4222-8222-222222222222';
const BRANCH_SET = '33333333-3333-4333-8333-333333333333';
const STAFF = '44444444-4444-4444-8444-444444444444';
const BRANCH = '66666666-6666-4666-8666-666666666666';
const USERS = [ADMIN, COMPANY, BRANCH_SET, STAFF];
const EMAILS = ['admin@test.local', 'company@test.local', 'branchset@test.local', 'staff@test.local'];
const ROLE_IDS = [931, 932, 933, 934];
const KEYS = ['smtp_pass', 'smtp_host', 'redis_url', 'redis_cache_enabled', 'smoke_flag'];
const sid = (i: number) => `55555555-5555-4555-8555-55555555556${i}`;

let failures = 0;
function check(name: string, cond: unknown, extra?: unknown) {
  if (cond) console.log(`ok   - ${name}`);
  else { failures++; console.log(`FAIL - ${name}`, extra ?? ''); }
}

if (await prisma.employees.count() !== 0) {
  await prisma.$disconnect();
  throw new Error('Smoke test requires a scratch database with an empty employees table');
}
await prisma.$executeRawUnsafe(`INSERT INTO public.branches (id, name, location) VALUES ('${BRANCH}', 'Main', '')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.employees (id, first_name, last_name, email, branch_id, employee_code) VALUES
  ('${ADMIN}', 'Ada', 'Admin', '${EMAILS[0]}', null, 'S1'), ('${COMPANY}', 'Cy', 'Company', '${EMAILS[1]}', null, 'S2'),
  ('${BRANCH_SET}', 'Bo', 'Branch', '${EMAILS[2]}', '${BRANCH}', 'S3'), ('${STAFF}', 'Sam', 'Staff', '${EMAILS[3]}', '${BRANCH}', 'S4')`);
await prisma.$executeRawUnsafe(`INSERT INTO public.app_roles (id, name, branch_id, allowed_modules, is_admin) VALUES
  (931, 'Super Admin', null, '{}', true), (932, 'Settings Officer', null, '{settings}', false),
  (933, 'Branch Settings', '${BRANCH}', '{settings}', false), (934, 'Staff', '${BRANCH}', '{dashboard}', false)`);
for (let i = 0; i < 4; i++) {
  await prisma.$executeRawUnsafe(`INSERT INTO public.user_role_assignments (user_id, email, role_id) VALUES ('${USERS[i]}', '${EMAILS[i]}', ${ROLE_IDS[i]})`);
  await prisma.$executeRawUnsafe(`INSERT INTO public.user_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ('${sid(i)}', '${USERS[i]}', 'x${i}', now() + interval '1 hour')`);
}
await prisma.system_settings.deleteMany({ where: { key: { in: KEYS } } });
await prisma.system_settings.createMany({ data: [
  { key: 'smtp_pass', value: 'secret-1' }, { key: 'smtp_host', value: 'mail.test.local' },
  { key: 'redis_url', value: 'redis://default:redis-pw@cache.test.local:6379' }, { key: 'redis_cache_enabled', value: 'true' },
] });

const app = express();
app.use(express.json());
app.use('/settings/system', systemSettingsRoutes);
app.use('/settings', settingsRoutes);
app.use(errorHandler);
const server = await new Promise<import('http').Server>((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Could not determine smoke-test port');
const baseUrl = `http://127.0.0.1:${address.port}`;
const [admin, company, branchSet, staff] = await Promise.all(USERS.map((id, i) => tokenService.signAccessToken({ id, email: EMAILS[i] }, sid(i))));
async function call(method: string, path: string, token: string, body?: object) {
  const res = await fetch(`${baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json().catch(() => ({})) as { data?: any } };
}
const saved = async (key: string) => (await prisma.system_settings.findFirst({ where: { key } }))?.value;

try {
  const read = await call('GET', '/settings/system?keys=smtp_pass,smtp_host,redis_url', staff);
  const row = (key: string) => (read.body.data || []).find((r: any) => r.key === key) || {};
  check('any signed-in user reads plain settings', read.status === 200 && row('smtp_host').value === 'mail.test.local', read);
  check('SMTP password is never returned', row('smtp_pass').value === '' && row('smtp_pass').is_set === true, row('smtp_pass'));
  check('Redis URL is treated as a secret', row('redis_url').value === '' && row('redis_url').is_set === true, row('redis_url'));
  check('full read leaks no secret', !JSON.stringify((await call('GET', '/settings/system', staff)).body).match(/secret-1|redis-pw/));
  check('invalid key list is rejected', (await call('GET', '/settings/system?keys=bad%20key', staff)).status === 400);

  const entry = { entries: [{ key: 'smoke_flag', value: 'on' }] };
  check('staff cannot write settings', (await call('PUT', '/settings/system', staff, entry)).status === 403);
  check('branch-bound settings role cannot write company settings', (await call('PUT', '/settings/system', branchSet, entry)).status === 403);
  check('company-wide settings role writes', (await call('PUT', '/settings/system', company, entry)).status === 200 && await saved('smoke_flag') === 'on');
  check('global admin writes', (await call('PUT', '/settings/system', admin, { entries: [{ key: 'smoke_flag', value: true }] })).status === 200 && await saved('smoke_flag') === 'true');
  await call('PUT', '/settings/system', admin, { entries: [{ key: 'smtp_pass', value: '' }, { key: 'smtp_host', value: 'mail2.test.local' }] });
  check('empty secret keeps the saved one', await saved('smtp_pass') === 'secret-1' && await saved('smtp_host') === 'mail2.test.local');
  await call('PUT', '/settings/system', admin, { entries: [{ key: 'smtp_pass', value: 'secret-2' }] });
  check('typed secret replaces the saved one', await saved('smtp_pass') === 'secret-2');
  check('unknown body fields are rejected', (await call('PUT', '/settings/system', admin, { entries: [{ key: 'smoke_flag', value: 'x', extra: 1 }] })).status === 400);

  check('staff cannot read Redis config', (await call('GET', '/settings/cache/config', staff)).status === 403);
  check('staff cannot toggle the cache', (await call('POST', '/settings/cache/toggle', staff, { enabled: false })).status === 403 && await saved('redis_cache_enabled') === 'true');
  check('staff cannot repoint Redis', (await call('POST', '/settings/cache/update-config', staff, { redisUrl: 'redis://evil.test.local:6379' })).status === 403);
  check('staff cannot clear the cache', (await call('POST', '/settings/cache/clear', staff)).status === 403);
  check('staff cannot send invite emails', (await call('POST', '/settings/smtp/send-invite', staff, { email: 'x@test.local', invite_link: 'https://evil.test' })).status === 403);
  check('branch settings role cannot send test emails', (await call('POST', '/settings/smtp/test', branchSet, { to: 'x@test.local' })).status === 403);
  const config = await call('GET', '/settings/cache/config', admin);
  check('admin sees Redis URL with password masked', config.status === 200 && !String(config.body.data?.redisUrl).includes('redis-pw') && String(config.body.data?.redisUrl).includes('cache.test.local'), config.body);
} finally {
  server.close();
  await prisma.system_settings.deleteMany({ where: { key: { in: KEYS } } });
  await prisma.audit_logs.deleteMany({ where: { actor_name: { in: EMAILS } } });
  await prisma.user_sessions.deleteMany({ where: { user_id: { in: USERS } } });
  await prisma.user_role_assignments.deleteMany({ where: { email: { in: EMAILS } } });
  await prisma.app_roles.deleteMany({ where: { id: { in: ROLE_IDS } } });
  await prisma.employees.deleteMany({ where: { id: { in: USERS } } });
  await prisma.branches.deleteMany({ where: { id: BRANCH } });
  await prisma.$disconnect();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
