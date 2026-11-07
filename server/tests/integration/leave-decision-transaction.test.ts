import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { PrismaClient } from '@prisma/client';
import { recordLeaveDecision, type ResolvedLeavePolicy } from '../../modules/leave/services/leave-decision-transaction.js';

const url = process.env.LEAVE_TEST_DATABASE_URL;
if (!url) throw new Error('Set LEAVE_TEST_DATABASE_URL to an isolated test database');
const prisma = new PrismaClient({ datasources: { db: { url } } });

test('decisions are scoped, idempotent, and advance the frozen policy transactionally', async () => {
  const owner = randomUUID(), first = randomUUID(), second = randomUUID(), outsider = randomUUID(), leave = randomUUID();
  for (const id of [owner, first, second, outsider]) await prisma.$executeRaw`INSERT INTO public.employees (id) VALUES (${id}::uuid)`;
  await prisma.$executeRaw`INSERT INTO public.leave_requests (id, employee_id, status, days) VALUES (${leave}::uuid, ${owner}::uuid, 'pending', 2)`;
  const snapshot: ResolvedLeavePolicy = { steps: [
    { id: 'first', step: 1, flowType: 'Employee', employeeId: first, participants: [first] },
    { id: 'second', step: 2, flowType: 'Employee', employeeId: second, participants: [second] },
  ] };
  let snapshots = 0;
  const provider = async () => { snapshots++; return snapshot; };
  const key = randomUUID();
  const base = { leaveId: leave, actorEmployeeId: first, idempotencyKey: key, stepId: 'first', action: 'approve' as const, note: '' };
  await assert.rejects(recordLeaveDecision(prisma, { ...base, actorEmployeeId: owner }, provider), /Self-approval/);
  await assert.rejects(recordLeaveDecision(prisma, { ...base, actorEmployeeId: outsider }, provider), /cannot act/);
  await assert.rejects(recordLeaveDecision(prisma, { ...base, actorEmployeeId: second, stepId: 'second' }, provider), /cannot act/);
  const concurrent = await Promise.all([recordLeaveDecision(prisma, base, provider), recordLeaveDecision(prisma, base, provider)]);
  assert.deepEqual(concurrent.map((result) => result.replayed).sort(), [false, true]);
  assert.ok(concurrent.every((result) => result.action === 'endorse' && result.status === 'pending'));
  await assert.rejects(recordLeaveDecision(prisma, { ...base, note: 'changed' }, provider), /Idempotency key/);
  assert.deepEqual(await recordLeaveDecision(prisma, { ...base, actorEmployeeId: second, stepId: 'second', idempotencyKey: randomUUID() }, provider), { replayed: false, action: 'approve', status: 'approved' });
  assert.deepEqual(await recordLeaveDecision(prisma, base, provider), { replayed: true, action: 'endorse', status: 'approved' });
  await assert.rejects(recordLeaveDecision(prisma, { ...base, idempotencyKey: randomUUID() }, provider), /no longer pending/);
  const events = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) AS count FROM public.leave_decision_events WHERE leave_request_id = ${leave}::uuid`;
  assert.equal(Number(events[0].count), 2);
  // Failed unauthorized transactions may call the provider, but cannot persist its snapshot.
  assert.ok(snapshots >= 1);
});

test('rejection is final and legacy endorsements are not silently discarded', async () => {
  const owner = randomUUID(), reviewer = randomUUID(), leave = randomUUID(), legacy = randomUUID();
  for (const id of [owner, reviewer]) await prisma.$executeRaw`INSERT INTO public.employees (id) VALUES (${id}::uuid)`;
  await prisma.$executeRaw`INSERT INTO public.leave_requests (id, employee_id, status, days) VALUES (${leave}::uuid, ${owner}::uuid, 'pending', 1)`;
  await prisma.$executeRaw`INSERT INTO public.leave_requests (id, employee_id, status, reason, days) VALUES (${legacy}::uuid, ${owner}::uuid, 'pending', '[Stage: Step 1 Endorsed by Manager]', 1)`;
  const snapshot: ResolvedLeavePolicy = { steps: [{ id: 'first', step: 1, flowType: 'Employee', employeeId: reviewer, participants: [reviewer] }] };
  const provider = async () => snapshot;
  const input = { leaveId: leave, actorEmployeeId: reviewer, idempotencyKey: randomUUID(), stepId: 'first', action: 'reject' as const, note: 'Not eligible' };
  await assert.rejects(recordLeaveDecision(prisma, { ...input, leaveId: legacy }, provider), /Legacy endorsements/);
  assert.deepEqual(await recordLeaveDecision(prisma, input, provider), { replayed: false, action: 'reject', status: 'rejected' });
  await assert.rejects(recordLeaveDecision(prisma, { ...input, idempotencyKey: randomUUID() }, provider), /no longer pending/);
});

test('disabled approvers cannot act on an existing policy snapshot', async () => {
  const owner = randomUUID(), reviewer = randomUUID(), leave = randomUUID();
  await prisma.$executeRaw`INSERT INTO public.employees (id) VALUES (${owner}::uuid), (${reviewer}::uuid)`;
  await prisma.$executeRaw`INSERT INTO public.leave_requests (id, employee_id, status, days) VALUES (${leave}::uuid, ${owner}::uuid, 'pending', 1)`;
  await prisma.$executeRaw`UPDATE public.employees SET status = 'inactive' WHERE id = ${reviewer}::uuid`;
  const provider = async (): Promise<ResolvedLeavePolicy> => ({ steps: [{ id: 'first', step: 1, flowType: 'Employee', employeeId: reviewer, participants: [reviewer] }] });
  await assert.rejects(recordLeaveDecision(prisma, { leaveId: leave, actorEmployeeId: reviewer, idempotencyKey: randomUUID(), stepId: 'first', action: 'approve', note: '' }, provider), /active employee/);
});

test.after(async () => { await prisma.$disconnect(); });
