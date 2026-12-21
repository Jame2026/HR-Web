import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import type { approval_instances } from '@prisma/client';
import { recordApprovalDecision } from '../modules/approval-flows/services/approval-decision.js';
import type { Tx } from '../modules/approval-flows/types/approval-flow.types.js';

const actor = { userId: 'reviewer', employeeId: randomUUID() };
const request = {
  id: randomUUID(), module: 'time_request', employee_id: randomUUID(), requester_user_ids: ['requester'],
  status: 'pending', decisions: [], version: 3, flow_snapshot: { name: 'Adjustment', stages: [
    { number: 1, mode: 'OR', groups: [[{ employeeId: actor.employeeId, userIds: [actor.userId], name: 'Supervisor' }]] },
  ] },
} as unknown as approval_instances;

test('reviewer void requires current assignment, eligible module and active employment', async () => {
  const tx = { employees: { findFirst: async () => null } } as unknown as Tx;
  for (const [instance, user] of [
    [request, { ...actor, userId: 'requester' }],
    [{ ...request, module: 'mission' }, actor],
    [{ ...request, employee_id: actor.employeeId }, actor],
  ] as const) {
    await assert.rejects(recordApprovalDecision(tx, instance, user, 'cancel', 'Void', 'reviewerVoid'), /cannot decide/);
  }
  await assert.rejects(recordApprovalDecision(tx, request, actor, 'cancel', 'Void', 'reviewerVoid'), /active employee/);
  await assert.rejects(recordApprovalDecision(tx, request, actor, 'cancel', 'Cancel'), /Only the requester/);
});

test('reviewer void and approval using the same version produce one decision and one notification batch', async () => {
  let version = request.version;
  let notices = 0;
  const tx = {
    system_settings: { findMany: async () => [] },
    employees: { findFirst: async () => ({ id: actor.employeeId }) },
    approval_instances: { updateMany: async ({ where }: { where: { version: number; status: string } }) => {
      assert.equal(where.status, 'pending');
      if (where.version !== version) return { count: 0 };
      version++;
      return { count: 1 };
    } },
    notifications: { createMany: async () => { notices++; } },
  } as unknown as Tx;
  const results = await Promise.allSettled([
    recordApprovalDecision(tx, request, actor, 'cancel', 'Void', 'reviewerVoid'),
    recordApprovalDecision(tx, request, actor, 'approve', 'Approve'),
  ]);
  assert.equal(results.filter(row => row.status === 'fulfilled').length, 1);
  const failure = results.find(row => row.status === 'rejected');
  assert.match(String(failure?.reason), /approval changed/);
  assert.equal(notices, 1);
});
