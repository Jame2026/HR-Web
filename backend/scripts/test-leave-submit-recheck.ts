import assert from 'node:assert/strict';
import test from 'node:test';

const employeeId = '00000000-0000-4000-8000-000000000001';
const conflict = { start_date: new Date('2026-12-23'), end_date: new Date('2026-12-24') };
let fingerprints: string[] = [];
let overlapResults: unknown[][] = [];
let created = 0;

const db = {
  $queryRaw: async (query: TemplateStringsArray) => {
    const sql = query.join('?');
    if (sql.includes('AS fingerprint')) return [{ fingerprint: fingerprints.shift() }];
    if (sql.includes('AS found')) return [{ found: false }];
    return [];
  },
  leave_types: { findMany: async () => [] },
  leave_requests: {
    findMany: async () => overlapResults.shift() ?? [],
    create: async ({ data }: { data: object }) => { created += 1; return { id: 'leave', ...data }; },
  },
  system_settings: { findMany: async () => [], findUnique: async () => null },
  $transaction: async (work: (tx: unknown) => Promise<unknown>) => work(db),
};
(globalThis as unknown as { prisma: unknown }).prisma = db;
const { leaveRequestMutationService } = await import('../modules/leave/services/leave-request-mutation.service.js');

const submit = () => leaveRequestMutationService.create({
  employeeId, leaveType: 'other', startDate: '2026-12-23', endDate: '2026-12-23', days: 1, reason: 'test', status: 'recorded',
  approval: { creatorUserId: null, branchId: null },
});

test('an unchanged employee is saved without repeating the checks', async () => {
  fingerprints = ['same', 'same']; overlapResults = [[], [conflict]]; created = 0;
  await submit();
  assert.equal(created, 1);
  assert.equal(overlapResults.length, 1);
});

test('leave saved between the checks and the lock is caught', async () => {
  fingerprints = ['before', 'after']; overlapResults = [[], [conflict]]; created = 0;
  await assert.rejects(submit(), /already has a pending or approved leave from 2026-12-23/);
  assert.equal(created, 0);
});

test('a failed check stops the request before it is saved', async () => {
  fingerprints = ['same', 'same']; overlapResults = [[conflict]]; created = 0;
  await assert.rejects(submit(), /already has a pending or approved leave/);
  assert.equal(created, 0);
});

test('half days are saved as calculated for every leave type', async () => {
  for (const days of [5.5, 0.5]) {
    fingerprints = ['same', 'same']; overlapResults = [[]];
    const saved = await leaveRequestMutationService.create({
      employeeId, leaveType: 'sick', startDate: '2026-12-01', endDate: '2026-12-07', days, reason: 'test', status: 'recorded',
      approval: { creatorUserId: null, branchId: null },
    });
    assert.equal(saved.days, days);
  }
});
