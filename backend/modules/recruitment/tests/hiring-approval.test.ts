import assert from 'node:assert/strict';
import test from 'node:test';
import type { approval_instances } from '@prisma/client';
import { applyHiringApproval, completedApprovalSteps } from '../services/hiring-approval.js';

const flow_snapshot = { stages: [{ number: 1, mode: 'OR' }, { number: 2, mode: 'CC' }, { number: 3, mode: 'OR' }, { number: 4, mode: 'AND' }] };
const instance = { request_id: 'req-1', flow_snapshot } as unknown as approval_instances;
const actor = { userId: 'u1', employeeId: null };

function fakeTx(status = 'pending') {
  const writes: Record<string, unknown>[] = [];
  const jobs: unknown[] = [];
  const tx = {
    hiring_requests: {
      findFirst: async () => ({ id: 'req-1', status, title: 'Cashier', branch_id: 'bu-a' }),
      updateMany: async ({ data }: { data: Record<string, unknown> }) => (writes.push(data), { count: 1 }),
      update: async () => ({}),
    },
    job_postings: { create: async () => (jobs.push(1), { id: 'job-1' }) },
    audit_logs: { create: async () => ({}) },
  } as unknown as Parameters<typeof applyHiringApproval>[0];
  return { tx, writes, jobs };
}

const result = (status: string, nextStep: number | null, decisions = [{ step: 1, userId: 'u1', action: 'approve' }]) =>
  ({ status, nextStep, step: 1, at: new Date(), decisions }) as unknown as Parameters<typeof applyHiringApproval>[2];

test('copy-only steps do not count as completed approvals', () => {
  assert.equal(completedApprovalSteps(flow_snapshot, 1), 0);
  assert.equal(completedApprovalSteps(flow_snapshot, 3), 1);
  assert.equal(completedApprovalSteps(flow_snapshot, 4), 2);
});

test('a finished step moves the requisition on without publishing a job', async () => {
  const { tx, writes, jobs } = fakeTx();
  await applyHiringApproval(tx, instance, result('pending', 3), actor, '', 'Sok');
  assert.equal(writes[0].status, 'pending_hr_review');
  assert.equal(writes[0].branch_approved_by, 'Sok');
  assert.equal(jobs.length, 0);
});

test('the final approval publishes one job, and a rejection none', async () => {
  const approved = fakeTx('pending_chairman_review');
  await applyHiringApproval(approved.tx, instance, result('approved', null), actor, '', 'Sok');
  assert.equal(approved.writes[0].status, 'approved');
  assert.equal(approved.jobs.length, 1);

  const rejected = fakeTx();
  await applyHiringApproval(rejected.tx, instance, result('rejected', null), actor, ' Budget ', 'Sok');
  assert.equal(rejected.writes[0].rejection_reason, 'Budget');
  assert.equal(rejected.jobs.length, 0);
});

test('one person cannot approve two steps, cancel, or decide a closed requisition', async () => {
  const twice = [{ step: 1, userId: 'u1', action: 'approve' }, { step: 3, userId: 'u1', action: 'approve' }];
  await assert.rejects(applyHiringApproval(fakeTx().tx, instance, result('pending', 4, twice), actor, '', 'Sok'), /already approved/);
  await assert.rejects(applyHiringApproval(fakeTx().tx, instance, result('cancelled', null), actor, '', 'Sok'), /instead of cancelling/);
  await assert.rejects(applyHiringApproval(fakeTx('approved').tx, instance, result('approved', null), actor, '', 'Sok'), /not awaiting/);
});
