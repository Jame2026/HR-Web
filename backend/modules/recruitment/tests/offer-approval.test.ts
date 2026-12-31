import assert from 'node:assert/strict';
import test from 'node:test';
import type { approval_instances } from '@prisma/client';
import { applyOfferApproval } from '../services/offer-approval.js';

const flow_snapshot = { stages: [{ number: 1, mode: 'OR' }, { number: 2, mode: 'OR' }] };
const instance = { request_id: 'offer-1', flow_snapshot } as unknown as approval_instances;
const actor = { userId: 'u1', employeeId: null };

function fakeTx(status = 'pending_bu_ceo') {
  const writes: Record<string, any>[] = [];
  const tx = {
    offer_letters: {
      findFirst: async () => ({ id: 'offer-1', status, signatories: { bu_ceo: { title: 'CEO' } } }),
      updateMany: async ({ data }: { data: Record<string, any> }) => (writes.push(data), { count: 1 }),
    },
    audit_logs: { create: async () => ({}) },
  } as unknown as Parameters<typeof applyOfferApproval>[0];
  return { tx, writes };
}

const result = (status: string, nextStep: number | null) =>
  ({ status, nextStep, step: 1, at: new Date(), decisions: [] }) as unknown as Parameters<typeof applyOfferApproval>[2];

test('a finished step signs the first box and moves the offer on', async () => {
  const { tx, writes } = fakeTx();
  await applyOfferApproval(tx, instance, result('pending', 2), actor, 'ok', 'Sok');
  assert.equal(writes[0].status, 'pending_hr_manager');
  assert.equal(writes[0].signatories.bu_ceo.name, 'Sok');
  assert.equal(writes[0].signatories.bu_ceo.title, 'CEO');
});

test('a step still waiting for more approvers signs nothing', async () => {
  const { tx, writes } = fakeTx();
  await applyOfferApproval(tx, instance, result('pending', 1), actor, '', 'Sok');
  assert.equal(writes[0].status, 'pending_bu_ceo');
  assert.equal(writes[0].signatories, undefined);
});

test('the last approval signs the final box; a rejection closes the offer', async () => {
  const approved = fakeTx('pending_hr_manager');
  await applyOfferApproval(approved.tx, instance, result('approved', null), actor, '', 'Dara');
  assert.equal(approved.writes[0].status, 'approved');
  assert.equal(approved.writes[0].signatories.chairwoman.name, 'Dara');

  const rejected = fakeTx();
  await applyOfferApproval(rejected.tx, instance, result('rejected', null), actor, ' Too high ', 'Dara');
  assert.equal(rejected.writes[0].rejection_reason, 'Too high');
});

test('an offer already past approval cannot be decided or cancelled', async () => {
  await assert.rejects(applyOfferApproval(fakeTx('issued').tx, instance, result('approved', null), actor, '', 'Sok'), /not awaiting/);
  await assert.rejects(applyOfferApproval(fakeTx().tx, instance, result('cancelled', null), actor, '', 'Sok'), /instead of cancelling/);
});
