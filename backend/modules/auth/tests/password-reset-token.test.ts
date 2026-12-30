import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prisma } from '../../../config/database.js';
import { resetWithToken } from '../services/password-reset-token.js';

const requestId = '11111111-1111-4111-8111-111111111111';

/** Replaces one Prisma delegate method for the duration of a test; no database is touched. */
function stub(delegate: object, method: string, result: (args: any) => unknown) {
  const calls: unknown[] = [];
  Object.defineProperty(delegate, method, { configurable: true, writable: true, value: async (args: unknown) => { calls.push(args); return result(args); } });
  return calls;
}

test('a pending request ID cannot be used as a reset token', async () => {
  const pending = { id: requestId, email: 'victim@example.com', user_id: requestId, status: 'pending' };
  stub(prisma.password_reset_requests, 'findFirst', ({ where }) => (where.id === requestId ? pending : null));
  stub(prisma.auth_tokens, 'findUnique', () => null);
  stub(prisma.users, 'findUnique', () => ({ id: requestId }));
  const passwordWrites = stub(prisma.users, 'update', () => ({}));

  await assert.rejects(resetWithToken(requestId, 'attacker-password'), /Invalid or expired/);
  assert.equal(passwordWrites.length, 0);
});
