import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { prisma } from '../../../config/database.js';
import { leaveRequestRoutes } from '../routes/leave-request.routes.js';
import { LeaveRequestMutationService, type LeaveMutationRow } from '../services/leave-request-mutation.service.js';

const id = '11111111-1111-4111-8111-111111111111';
const otherId = '22222222-2222-4222-8222-222222222222';
const row = (leaveId: string): LeaveMutationRow => ({
  id: leaveId, employee_id: otherId, status: 'pending', reason: null, branchId: null, reportsTo: null, lineManager: null,
});

function validate(path: string, method: string, body: unknown): unknown {
  const layer = (leaveRequestRoutes as any).stack.find((item: any) => item.route?.path === path && item.route.methods[method]);
  const handler = layer.route.stack.at(-2).handle;
  let failure: unknown;
  handler({ body }, {}, (error: unknown) => { failure = error; });
  return failure;
}

async function runDelete(leaves: LeaveMutationRow[], count: number) {
  const audits: any[] = [];
  const tx = {
    leave_requests: { updateMany: async () => ({ count }) },
    audit_logs: { createMany: async ({ data }: any) => { audits.push(...data); } },
  };
  const original = prisma.$transaction;
  (prisma as any).$transaction = mock.fn(async (run: any) => run(tx));
  try {
    await new LeaveRequestMutationService().deleteWithReason(leaves, 'Entered twice', { name: 'HR', role: 'Admin' });
    return audits;
  } finally {
    (prisma as any).$transaction = original;
  }
}

test('delete routes reject a missing, blank or oversized reason', () => {
  for (const reason of [undefined, '', '   ', 'x'.repeat(2001)]) {
    assert.ok(validate('/:id', 'delete', { reason }));
    assert.ok(validate('/bulk-delete', 'post', { ids: [id], reason }));
  }
  assert.equal(validate('/:id', 'delete', { reason: 'Entered twice' }), undefined);
  assert.equal(validate('/bulk-delete', 'post', { ids: [id], reason: 'Entered twice' }), undefined);
});

test('every deleted request gets its own audit entry with the reason', async () => {
  const audits = await runDelete([row(id), row(otherId)], 2);
  assert.deepEqual(audits.map((entry) => entry.entity_id), [id, otherId]);
  assert.ok(audits.every((entry) => entry.entity_type === 'leave_request' && entry.metadata.reason === 'Entered twice'));
});

test('a request changed meanwhile stops the delete', async () => {
  await assert.rejects(runDelete([row(id), row(otherId)], 1), /changed by someone else/);
});
