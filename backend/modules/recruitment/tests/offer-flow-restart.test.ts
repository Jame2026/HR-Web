import assert from 'node:assert/strict';
import test from 'node:test';
import { restartOfferFlow } from '../services/offer-flow.js';
import { applyOfferApproval } from '../services/offer-approval.js';

const EMPLOYEE = '00000000-0000-4000-8000-000000000001';
const reviewer = { employeeId: EMPLOYEE, userIds: ['u1'], name: 'Sok' };
const flow_snapshot = { name: 'Offers', stages: [{ number: 1, mode: 'OR', groups: [[reviewer]] }] };
const previous = [{ step: 1, userId: 'u1', employeeId: EMPLOYEE, action: 'approve', remark: '', at: new Date().toISOString() }];

test('a restart keeps the same flow and approvers, clears decisions and records the old ones', async () => {
  const instance = {
    id: 'i1', module: 'offer_letter', request_id: 'offer-1', status: 'pending', current_step: 1, branch_id: null,
    flow_snapshot, decisions: previous, request_summary: { title: 'OFF-1', fields: [] },
  };
  const updates: Record<string, unknown>[] = [];
  const logs: Record<string, any>[] = [];
  const tx = {
    approval_instances: {
      findUniqueOrThrow: async () => instance,
      update: async ({ data }: { data: Record<string, unknown> }) => (updates.push(data), { ...instance, ...data, decisions: [] }),
    },
    audit_logs: { create: async ({ data }: { data: Record<string, any> }) => (logs.push(data), {}) },
    notifications: { createMany: async () => ({ count: 1 }) },
  } as unknown as Parameters<typeof restartOfferFlow>[0];

  await restartOfferFlow(tx, 'i1', null);

  assert.deepEqual(updates[0].decisions, []);
  assert.equal(updates[0].current_step, 1);
  assert.equal('flow_snapshot' in updates[0], false);
  assert.equal(logs[0].metadata.previous_decisions.length, 1);
});

test('the proposer cannot decide their own offer', async () => {
  const tx = {
    offer_letters: { findFirst: async () => ({ id: 'offer-1', status: 'pending_bu_ceo', proposed_by_id: 'e1' }) },
  } as unknown as Parameters<typeof applyOfferApproval>[0];
  const result = { status: 'approved', decisions: [] } as unknown as Parameters<typeof applyOfferApproval>[2];
  await assert.rejects(
    applyOfferApproval(tx, { request_id: 'offer-1' } as never, result, { userId: 'u1', employeeId: 'e1' }, '', 'Sok'),
    /you proposed/,
  );
});
