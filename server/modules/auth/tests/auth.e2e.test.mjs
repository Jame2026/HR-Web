import { beforeAll, afterAll } from '@jest/globals';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from './support/http-harness.mjs';
import { authContract } from './support/auth-contract.mjs';

// Fail before importing the application: never inherit the local development DB.
const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl || process.env.AUTH_E2E_ALLOW_TEST_WRITES !== '1') {
  throw new Error('Set TEST_DATABASE_URL to an isolated PostgreSQL test database and AUTH_E2E_ALLOW_TEST_WRITES=1. This suite inserts and removes only its own fixtures.');
}
const databaseName = new URL(databaseUrl).pathname.slice(1);
if (!/(^|[_-])test([_-]|$)/i.test(databaseName)) {
  throw new Error('The isolated database name must contain a separate test segment (for example hr_test).');
}
configureEnvironment(databaseUrl);
const { prisma } = await import('../../../config/database.js');
const app = await createTestApp();
const accounts = {};
const userIds = [];
const roleIds = [];
const runId = randomUUID();
let branchId;

beforeAll(async () => {
  const branch = await prisma.branches.create({ data: { name: `Jest ${runId}`, location: 'isolated test fixture' } });
  branchId = branch.id;
  for (const kind of ['admin', 'staff', 'branch']) {
    const email = `${runId}-${kind}@example.invalid`;
    const password = `Jest-only-${randomUUID()}`;
    const user = await prisma.users.create({ data: {
      id: randomUUID(), email, encrypted_password: await bcrypt.hash(password, 4),
      aud: 'authenticated', role: 'authenticated', email_confirmed_at: new Date(),
      is_sso_user: false, is_anonymous: false,
    } });
    userIds.push(user.id);
    const role = await prisma.app_roles.create({ data: {
      name: kind === 'branch' ? `Branch Admin ${runId}` : `${kind} ${runId}`,
      branch_id: kind === 'branch' ? branchId : null,
      is_admin: kind !== 'staff', allowed_modules: kind === 'admin' ? ['*'] : ['dashboard'],
    } });
    roleIds.push(role.id);
    await prisma.user_role_assignments.create({ data: { user_id: user.id, email, role_id: role.id } });
    accounts[kind] = { email, password };
  }
});

afterAll(async () => {
  try {
    // Scoped IDs only, including partial setup failures. No reset/truncate/schema changes.
    await prisma.user_sessions.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.user_role_assignments.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.users.deleteMany({ where: { id: { in: userIds } } });
    await prisma.app_roles.deleteMany({ where: { id: { in: roleIds } } });
    if (branchId) await prisma.branches.delete({ where: { id: branchId } });
  } finally {
    await prisma.$disconnect();
  }
});

authContract(app, accounts);
