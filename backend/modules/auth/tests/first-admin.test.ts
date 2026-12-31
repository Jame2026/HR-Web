import assert from 'node:assert/strict';
import test from 'node:test';
import type { PrismaClient } from '@prisma/client';
import { createFirstAdmin } from '../services/first-admin.js';

function fakeDb(existingAccounts: number) {
  const created: Record<string, Record<string, unknown>> = {};
  const create = (model: string) => async ({ data }: { data: Record<string, unknown> }) => (created[model] = { id: 1, ...data });
  const tx = {
    $executeRaw: async () => 0,
    users: { count: async () => existingAccounts, create: create('users') },
    app_roles: { findFirst: async () => null, create: create('app_roles') },
    user_role_assignments: { deleteMany: async () => ({ count: 0 }), create: create('user_role_assignments') },
  };
  return { created, db: { $transaction: (run: (client: typeof tx) => unknown) => run(tx) } as unknown as PrismaClient };
}

const input = { email: 'Owner@Abc.test', password: 'a-long-password', displayName: 'Owner' };

test('an empty installation gets one group-wide admin with a hashed password', async () => {
  const { db, created } = fakeDb(0);
  assert.equal((await createFirstAdmin(db, input)).email, 'owner@abc.test');
  assert.equal(created.app_roles.is_admin, true);
  assert.equal(created.app_roles.category, 'super_admin');
  assert.equal(created.user_role_assignments.user_id, created.users.id);
  assert.notEqual(created.users.encrypted_password, input.password);
});

test('an installation that already has accounts is refused', async () => {
  const { db, created } = fakeDb(1);
  await assert.rejects(createFirstAdmin(db, input), /already has accounts/);
  assert.deepEqual(created, {});
});

test('a short password is refused', async () => {
  await assert.rejects(createFirstAdmin(fakeDb(0).db, { ...input, password: 'short' }));
});
