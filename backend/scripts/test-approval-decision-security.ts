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
    [{ ...request, module: 'asset_purchase' }, actor],
    [{ ...request, employee_id: actor.employeeId }, actor],
  ] as const) {
    await assert.rejects(recordApprovalDecision(tx, instance, user, 'cancel', 'Void', 'reviewerVoid'), /cannot decide/);
  }
  await assert.rejects(recordApprovalDecision(tx, request, actor, 'cancel', 'Void', 'reviewerVoid'), /active employee/);
  await assert.rejects(recordApprovalDecision(tx, request, actor, 'cancel', 'Cancel'), /Only the requester/);
});

test('a leave CC can approve, reject or void a pending request, but outsiders and the applicant cannot', async () => {
  const cc = { userId: 'cc', employeeId: randomUUID() };
  const [step] = (request.flow_snapshot as { stages: unknown[] }).stages;
  const leave = {
    ...request, module: 'leave',
    flow_snapshot: { name: 'Leave', stages: [step, { number: 2, mode: 'CC', groups: [[{ employeeId: cc.employeeId, userIds: [cc.userId], name: 'HR' }]] }] },
  } as unknown as approval_instances;
  const tx = {
    system_settings: { findMany: async () => [] },
    employees: { findFirst: async () => ({ id: cc.employeeId }) },
    approval_instances: { updateMany: async () => ({ count: 1 }) },
    notifications: { createMany: async () => undefined },
  } as unknown as Tx;
  const approved = await recordApprovalDecision(tx, leave, cc, 'approve', 'ok');
  assert.deepEqual([approved.status, approved.step, approved.byCc], ['approved', 2, true]);
  assert.equal((await recordApprovalDecision(tx, leave, cc, 'reject', 'no')).status, 'rejected');
  assert.equal((await recordApprovalDecision(tx, leave, cc, 'cancel', 'void', 'reviewerVoid')).status, 'cancelled');
  const outsider = { userId: 'other', employeeId: randomUUID() };
  await assert.rejects(recordApprovalDecision(tx, leave, outsider, 'approve', 'x'), /cannot decide/);
  await assert.rejects(recordApprovalDecision(tx, leave, outsider, 'cancel', 'x', 'reviewerVoid'), /cannot decide/);
  await assert.rejects(recordApprovalDecision(tx, { ...leave, employee_id: cc.employeeId }, cc, 'approve', 'x'), /cannot decide/);
});

test('a line manager or Head of Department outside the approval flow can void leave only', async () => {
  const manager = { userId: 'manager', employeeId: randomUUID() };
  const tx = {
    system_settings: { findMany: async () => [] },
    employees: { findFirst: async () => ({ id: manager.employeeId }) },
    approval_instances: { updateMany: async () => ({ count: 1 }) },
    notifications: { createMany: async () => undefined },
  } as unknown as Tx;
  const leave = { ...request, module: 'leave' } as approval_instances;
  assert.equal((await recordApprovalDecision(tx, leave, manager, 'cancel', 'void', 'managerVoid')).status, 'cancelled');
  await assert.rejects(recordApprovalDecision(tx, leave, manager, 'approve', 'x', 'managerVoid'), /cannot decide/);
  await assert.rejects(recordApprovalDecision(tx, request, manager, 'cancel', 'x', 'managerVoid'), /cannot decide/);
  await assert.rejects(recordApprovalDecision(tx, { ...leave, employee_id: manager.employeeId }, manager, 'cancel', 'x', 'managerVoid'), /cannot decide/);
  const inactive = { ...tx, employees: { findFirst: async () => null } } as unknown as Tx;
  await assert.rejects(recordApprovalDecision(inactive, leave, manager, 'cancel', 'x', 'managerVoid'), /active employee/);
});

test('a Super Admin can finish any leave request except their own, and only leave', async () => {
  const admin = { userId: 'admin', employeeId: randomUUID() };
  const [step] = (request.flow_snapshot as { stages: unknown[] }).stages;
  const leave = { ...request, module: 'leave', flow_snapshot: { name: 'Leave', stages: [step, { ...(step as object), number: 2 }] } } as unknown as approval_instances;
  const tx = {
    system_settings: { findMany: async () => [] },
    employees: { findFirst: async () => null },
    approval_instances: { updateMany: async () => ({ count: 1 }) },
    notifications: { createMany: async () => undefined },
  } as unknown as Tx;
  const as = { name: 'System Owner' };
  const approved = await recordApprovalDecision(tx, leave, admin, 'approve', 'ok', 'requester', as);
  assert.deepEqual([approved.status, approved.decisions.at(-1)?.name], ['approved', 'System Owner']);
  assert.equal((await recordApprovalDecision(tx, leave, admin, 'reject', 'no', 'requester', as)).status, 'rejected');
  assert.equal((await recordApprovalDecision(tx, leave, admin, 'cancel', 'void', 'managerVoid', as)).status, 'cancelled');
  assert.equal((await recordApprovalDecision(tx, leave, actor, 'approve', 'ok', 'requester', as)).status, 'pending');
  await assert.rejects(recordApprovalDecision(tx, { ...leave, employee_id: admin.employeeId }, admin, 'approve', 'x', 'requester', as), /cannot decide/);
  await assert.rejects(recordApprovalDecision(tx, request, admin, 'approve', 'x', 'requester', as), /cannot decide/);
  await assert.rejects(recordApprovalDecision(tx, leave, admin, 'approve', 'x'), /cannot decide/);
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
