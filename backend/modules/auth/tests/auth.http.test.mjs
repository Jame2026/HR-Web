import { jest, test, expect } from '@jest/globals';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import { configureEnvironment, createTestApp } from './support/http-harness.mjs';
import { authContract } from './support/auth-contract.mjs';

configureEnvironment('postgresql://127.0.0.1:1/auth_http_test');
const accounts = {};
const users = [];
const roles = [];
const sessions = new Map();
for (const kind of ['admin', 'staff', 'branch']) {
  const email = `${kind}@auth-test.example.invalid`;
  const password = `Test-only-${randomUUID()}`;
  accounts[kind] = { email, password };
  const user = { id: randomUUID(), email, encrypted_password: await bcrypt.hash(password, 4), deleted_at: null, banned_until: null };
  users.push(user);
  roles.push({ user_id: user.id, email, app_roles: { id: BigInt(roles.length + 1), name: kind === 'branch' ? 'Branch Admin' : kind, branch_id: kind === 'branch' ? randomUUID() : null, is_admin: kind !== 'staff', allowed_modules: kind === 'admin' ? ['*'] : ['dashboard'] } });
}
const lookupUser = where => users.find(u => where.id === u.id || where.OR?.some(condition => condition.email?.equals?.toLowerCase() === u.email));
const mock = implementation => jest.fn(implementation);
// Only the persistence boundary is replaced; unsupported calls fail immediately.
const prisma = {
  users: {
    findFirst: mock(async ({ where }) => lookupUser(where) ?? null),
    findUnique: mock(async ({ where }) => lookupUser(where) ?? null),
    update: mock(async ({ where, data }) => Object.assign(lookupUser(where), data)),
  },
  employees: { findFirst: mock(async () => null) },
  system_settings: { findUnique: mock(async () => null), findMany: mock(async () => []) },
  user_role_assignments: { findFirst: mock(async ({ where }) => roles.find(role => where.OR?.some(condition => condition.user_id === role.user_id || condition.email?.equals?.toLowerCase() === role.email)) ?? null) },
  app_roles: { findMany: mock(async () => roles.map(role => role.app_roles)) },
  user_sessions: {
    create: mock(async ({ data }) => { const row = { id: randomUUID(), revoked_at: null, ...data }; sessions.set(row.id, row); return { ...row }; }),
    findUnique: mock(async ({ where }) => { const row = where.id ? sessions.get(where.id) : [...sessions.values()].find(s => s.refresh_token_hash === where.refresh_token_hash); return row ? { ...row } : null; }),
    update: mock(async ({ where, data }) => { Object.assign(sessions.get(where.id), data); return { ...sessions.get(where.id) }; }),
    updateMany: mock(async ({ where, data }) => {
      let count = 0;
      for (const row of sessions.values()) if (row.refresh_token_hash === where.refresh_token_hash && row.revoked_at === null) { Object.assign(row, data); count++; }
      return { count };
    }),
  },
};
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma }));
const app = await createTestApp();
authContract(app, accounts);

test('rejects a signed access token with a non-string session ID', async () => {
  const { tokenService } = await import('../services/token.service.js');
  const token = await new SignJWT({ sid: { id: 'invalid' } })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(randomUUID())
    .sign(new TextEncoder().encode(process.env.AUTH_JWT_SECRET));
  expect(await tokenService.verifyAccessToken(token)).toBeNull();
});
