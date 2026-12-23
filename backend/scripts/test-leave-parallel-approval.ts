import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import type { approval_instances } from '@prisma/client';
import { recordApprovalDecision } from '../modules/approval-flows/services/approval-decision.js';
import { startRequestApproval } from '../modules/approval-flows/services/approval-request-start.js';
import type { FlowSnapshot } from '../modules/approval-flows/policies/approval-policy.js';
import type { Tx } from '../modules/approval-flows/types/approval-flow.types.js';

const person = (name: string) => ({ userId: name, employeeId: randomUUID() });
const supervisor = person('supervisor');
const head = person('head');
const cc = person('cc');
const reviewer = (who: typeof head) => ({ employeeId: who.employeeId, userIds: [who.userId], name: who.userId });
const both: FlowSnapshot = { name: 'Leave', orderedCc: true, parallel: true, stages: [
  { number: 1, mode: 'AND', groups: [[reviewer(supervisor)]] },
  { number: 2, mode: 'AND', groups: [[reviewer(head)]] },
  { number: 3, mode: 'CC', groups: [[reviewer(cc)]] },
] };
const either: FlowSnapshot = { ...both, stages: [
  { number: 1, mode: 'OR', groups: [[reviewer(supervisor)], [reviewer(head)]] }, both.stages[2],
] };

function setup(flow_snapshot: FlowSnapshot) {
  const sent: { to: string; title: string }[] = [];
  let row = {} as approval_instances;
  const tx = {
    system_settings: { findMany: async () => [] },
    employees: { findFirst: async () => ({ id: 'active' }) },
    approval_instances: {
      create: async ({ data }: { data: object }) => (row = { id: randomUUID(), status: 'pending', decisions: [], version: 0, ...data } as unknown as approval_instances),
      updateMany: async ({ where, data }: { where: { version: number }; data: object }) => {
        if (where.version !== row.version) return { count: 0 };
        row = { ...row, ...data, version: row.version + 1 } as approval_instances;
        return { count: 1 };
      },
    },
    notifications: { createMany: async ({ data }: { data: { recipient_user_id: string; title: string }[] }) => {
      sent.push(...data.map(item => ({ to: item.recipient_user_id, title: item.title.split(' · ')[1] })));
    } },
  } as unknown as Tx;
  const submit = () => startRequestApproval(tx, {
    flowId: randomUUID(), snapshot: flow_snapshot, reviewerRows: [], requesterIds: ['applicant'],
    employeeId: randomUUID(), branchId: null, module: 'leave', employeeName: 'Applicant',
  }, randomUUID(), { title: 'Annual leave' } as never);
  const decide = (who: typeof head, action: 'approve' | 'reject') => recordApprovalDecision(tx, row, who, action, 'note');
  const take = () => sent.splice(0).map(item => `${item.to}: ${item.title}`).sort();
  return { submit, decide, take };
}

test('supervisor, head and CC are all notified when the request is submitted', async () => {
  for (const snapshot of [both, either]) {
    const { submit, take } = setup(snapshot);
    await submit();
    assert.deepEqual(take(), ['cc: Submitted (CC)', 'head: Approval required', 'supervisor: Approval required']);
  }
});

test('when both must approve, the head can approve first and nobody is asked twice', async () => {
  const { submit, decide, take } = setup(both);
  await submit(); take();
  assert.deepEqual([(await decide(head, 'approve')).status, take()], ['pending', []]);
  await assert.rejects(decide(head, 'approve'), /cannot decide/);
  assert.equal((await decide(supervisor, 'approve')).status, 'approved');
  assert.deepEqual(take(), ['applicant: Approved', 'cc: Approved']);
});

test('when either may approve, one approval finishes the request', async () => {
  const { submit, decide } = setup(either);
  await submit();
  assert.equal((await decide(head, 'approve')).status, 'approved');
  await assert.rejects(decide(supervisor, 'approve'), /no longer pending/);
});

test('a rejection closes the request and tells the approver who was still waiting', async () => {
  const { submit, decide, take } = setup(both);
  await submit(); take();
  assert.equal((await decide(head, 'reject')).status, 'rejected');
  assert.deepEqual(take(), ['applicant: Rejected', 'cc: Rejected', 'supervisor: Rejected']);
});

test('someone who is both supervisor and head approves once', async () => {
  const { submit, decide } = setup({ ...both, stages: [both.stages[0], { number: 2, mode: 'AND', groups: [[reviewer(supervisor)]] }] });
  await submit();
  const result = await decide(supervisor, 'approve');
  assert.deepEqual([result.status, result.decisions.map(item => item.step)], ['approved', [1, 2]]);
});

test('a request submitted before this change keeps its step order', async () => {
  const { parallel: _parallel, ...ordered } = both;
  const { submit, decide, take } = setup(ordered);
  await submit();
  assert.deepEqual(take(), ['supervisor: Approval required']);
  await assert.rejects(decide(head, 'approve'), /cannot decide/);
  await decide(supervisor, 'approve');
  assert.deepEqual(take(), ['head: Approval required']);
});
