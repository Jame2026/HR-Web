import assert from 'node:assert/strict';
import test from 'node:test';

import { reasonPolicyForActor } from '../../modules/attendance/services/attendance-reason-actor.js';

/**
 * A stub delegate that records the where-clause it was asked to run and returns
 * the given assignment. It also rejects a non-UUID user_id the way Postgres does
 * for this model's @db.Uuid column, so a bad value fails here rather than
 * silently passing.
 */
function fakeDb(assignment: { app_roles: unknown } | null) {
  const calls: unknown[] = [];
  const db = {
    user_role_assignments: {
      findFirst: async (args: { where: { OR?: Array<{ user_id?: string }> } }) => {
        calls.push(args.where);
        for (const branch of args.where.OR ?? []) {
          if (branch.user_id !== undefined && !/^[0-9a-f-]{36}$/i.test(branch.user_id)) {
            throw new Error('Inconsistent column data: Error creating UUID');
          }
        }
        return assignment;
      },
    },
  };
  return { db: db as never, calls };
}

test('a missing actor demands both reasons', async () => {
  const { db, calls } = fakeDb(null);
  assert.deepEqual(await reasonPolicyForActor(null, db), { lateReason: true, earlyReason: true });
  assert.deepEqual(await reasonPolicyForActor(undefined, db), { lateReason: true, earlyReason: true });
  assert.equal(calls.length, 0, 'no lookup should run without an actor');
});

test('an actor with no usable identity demands both reasons without querying', async () => {
  const { db, calls } = fakeDb(null);
  assert.deepEqual(await reasonPolicyForActor({}, db), { lateReason: true, earlyReason: true });
  assert.deepEqual(await reasonPolicyForActor({ userId: '', email: '   ' }, db), {
    lateReason: true,
    earlyReason: true,
  });
  assert.equal(calls.length, 0);
});

test('a global admin short-circuits without querying', async () => {
  const { db, calls } = fakeDb(null);
  const policy = await reasonPolicyForActor({ userId: 'anything', isGlobalAdmin: true }, db);
  assert.deepEqual(policy, { lateReason: true, earlyReason: true });
  assert.equal(calls.length, 0);
});

test('the stored flags of the matching role are used', async () => {
  const { db } = fakeDb({ app_roles: { attendance_late_reason: false, attendance_early_reason: true } });
  assert.deepEqual(await reasonPolicyForActor({ userId: '5d4fc7b5-0b79-4b85-bb9c-10ae5756ce5b' }, db), {
    lateReason: false,
    earlyReason: true,
  });
});

test('a malformed user id is dropped instead of discarding the email', async () => {
  // user_id is a uuid column; sending a bad one used to make the whole lookup
  // throw, losing the perfectly good email match and re-demanding a reason.
  const { db, calls } = fakeDb({ app_roles: { attendance_late_reason: false, attendance_early_reason: false } });
  const policy = await reasonPolicyForActor({ userId: 'not-a-uuid', email: 'person@example.com' }, db);

  assert.deepEqual(policy, { lateReason: false, earlyReason: false });
  const [where] = calls as Array<{ OR: Array<Record<string, unknown>> }>;
  assert.equal(where.OR.length, 1, 'only the email branch should survive');
  assert.deepEqual(where.OR[0], { email: { equals: 'person@example.com', mode: 'insensitive' } });
});

test('a malformed user id alone demands both reasons without querying', async () => {
  const { db, calls } = fakeDb(null);
  assert.deepEqual(await reasonPolicyForActor({ userId: 'not-a-uuid' }, db), {
    lateReason: true,
    earlyReason: true,
  });
  assert.equal(calls.length, 0);
});

test('an email is trimmed and matched case-insensitively', async () => {
  const { db, calls } = fakeDb({ app_roles: { attendance_late_reason: true, attendance_early_reason: true } });
  await reasonPolicyForActor({ email: '  Person@Example.COM  ' }, db);
  const [where] = calls as Array<{ OR: Array<Record<string, unknown>> }>;
  assert.deepEqual(where.OR[0], { email: { equals: 'Person@Example.COM', mode: 'insensitive' } });
});

test('a failed lookup falls back to demanding a reason', async () => {
  const db = {
    user_role_assignments: {
      findFirst: async () => {
        throw new Error('connection lost');
      },
    },
  } as never;
  assert.deepEqual(await reasonPolicyForActor({ userId: '5d4fc7b5-0b79-4b85-bb9c-10ae5756ce5b' }, db), {
    lateReason: true,
    earlyReason: true,
  });
});
