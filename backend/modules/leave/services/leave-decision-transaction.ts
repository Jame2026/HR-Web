import { z } from 'zod';
import { Prisma, type PrismaClient } from '@prisma/client';
import { evaluateApprovalStages, type ApprovalPolicyStep } from '../policies/leave-approval-policy.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { assertLeaveYearOpen } from './annual-leave-year-lock.js';

const snapshotSchema = z.object({
  steps: z.array(z.object({
    id: z.string().min(1).max(256), step: z.number().int().positive(), flowType: z.string().min(1),
    approvalCondition: z.string().optional(), conditionPrefix: z.string().optional(),
    condition: z.string().optional(), employeeId: z.uuid().optional(),
    participants: z.array(z.uuid()).min(1).max(100),
  }).strict()).min(1).max(100),
}).strict();

export type ResolvedLeavePolicy = z.infer<typeof snapshotSchema>;
export interface LeaveDecisionInput {
  leaveId: string;
  actorEmployeeId: string;
  idempotencyKey: string;
  stepId: string;
  action: 'approve' | 'reject';
  note: string;
}
type Transaction = Prisma.TransactionClient;
type SnapshotProvider = (tx: Transaction, leaveId: string) => Promise<ResolvedLeavePolicy>;

function evaluateDecision(snapshot: ResolvedLeavePolicy, events: Array<{ step_id: string; actor_employee_id: string }>, input: LeaveDecisionInput, days: number) {
  const decisions = events.map((event) => ({ stepId: event.step_id, employeeId: event.actor_employee_id }));
  const resolve = (step: ApprovalPolicyStep) => snapshot.steps.find((entry) => entry.id === step.id)?.participants || null;
  const before = evaluateApprovalStages(snapshot.steps, decisions, input.actorEmployeeId, resolve, days);
  if (before.state === 'invalid') throw new ConflictError(before.reason);
  if (before.state !== 'pending' || !before.eligibleStepIds.includes(input.stepId)) throw new ForbiddenError('You cannot act on this approval stage');
  const after = input.action === 'approve'
    ? evaluateApprovalStages(snapshot.steps, [...decisions, { stepId: input.stepId, employeeId: input.actorEmployeeId }], input.actorEmployeeId, resolve, days)
    : null;
  if (after?.state === 'invalid') throw new ConflictError(after.reason);
  if (input.action === 'reject') return { action: 'reject' as const, status: 'rejected' as const };
  const action = after?.state === 'complete' ? 'approve' : 'endorse';
  const status = action === 'approve' ? 'approved' : 'pending';
  return { action, status };
}

/** Not exposed to HTTP: policy selection and participant resolution must be server-derived. */
export async function recordLeaveDecision(client: PrismaClient, input: LeaveDecisionInput, makeSnapshot: SnapshotProvider) {
  const valid = z.object({
    leaveId: z.uuid(), actorEmployeeId: z.uuid(), idempotencyKey: z.uuid(),
    stepId: z.string().min(1).max(256), action: z.enum(['approve', 'reject']), note: z.string().max(2000),
  }).strict().safeParse(input);
  if (!valid.success) throw new ValidationError('Invalid leave decision');

  return client.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string; employee_id: string; status: string; reason: string | null; days: number; start_date: Date; end_date: Date }>>`
      SELECT id, employee_id, status, reason, days, start_date, end_date FROM public.leave_requests
      WHERE id = ${input.leaveId}::uuid AND deleted_at IS NULL FOR UPDATE`;
    const leave = rows[0];
    if (!leave) throw new NotFoundError('Leave request not found');
    const dates = { start: leave.start_date, end: leave.end_date };
    if (leave.employee_id === input.actorEmployeeId) throw new ForbiddenError('Self-approval is not allowed');
    const actor = await tx.employees.findFirst({
      where: { id: input.actorEmployeeId, deleted_at: null, status: 'active' }, select: { id: true },
    });
    if (!actor) throw new ForbiddenError('An active employee account is required');

    const prior = await tx.$queryRaw<Array<{ leave_request_id: string; step_id: string; action: string; note: string }>>`
      SELECT leave_request_id, step_id, action, note FROM public.leave_decision_events
      WHERE actor_employee_id = ${input.actorEmployeeId}::uuid AND idempotency_key = ${input.idempotencyKey}::uuid`;
    if (prior.length) {
      const event = prior[0];
      const sameAction = input.action === 'approve' ? event.action !== 'reject' : event.action === 'reject';
      if (event.leave_request_id !== input.leaveId || event.step_id !== input.stepId || event.note !== input.note || !sameAction) {
        throw new ConflictError('Idempotency key was already used for another decision');
      }
      return { replayed: true, action: event.action, status: leave.status };
    }
    if (leave.status.toLowerCase() !== 'pending') throw new ConflictError('Leave request is no longer pending');
    // A decision changes what the year consumed, so a rolled-over year must be re-run first.
    await assertLeaveYearOpen(tx, leave.employee_id, [dates.start, dates.end]);

    const stored = await tx.$queryRaw<Array<{ policy_snapshot: unknown }>>`
      SELECT policy_snapshot FROM public.leave_decision_policies WHERE leave_request_id = ${input.leaveId}::uuid`;
    if (!stored.length && /\[Stage:\s*(?:BU Admin|Manager|Step 1|Supervisor) Endorsed/i.test(leave.reason || '')) {
      throw new ConflictError('Legacy endorsements require reconciliation before using the new workflow');
    }
    const candidate: unknown = stored.length ? stored[0].policy_snapshot : await makeSnapshot(tx, input.leaveId);
    const parsed = snapshotSchema.safeParse(candidate);
    if (!parsed.success) throw new ConflictError('Leave approval policy is incomplete');
    const snapshot = parsed.data;
    const events = await tx.$queryRaw<Array<{ step_id: string; actor_employee_id: string }>>`
      SELECT step_id, actor_employee_id FROM public.leave_decision_events
      WHERE leave_request_id = ${input.leaveId}::uuid AND action IN ('endorse', 'approve')`;
    const { action, status } = evaluateDecision(snapshot, events, input, leave.days);
    if (!stored.length) {
      await tx.$executeRaw`INSERT INTO public.leave_decision_policies (leave_request_id, policy_snapshot) VALUES (${input.leaveId}::uuid, ${JSON.stringify(snapshot)}::jsonb)`;
    }
    await tx.$executeRaw`INSERT INTO public.leave_decision_events (leave_request_id, actor_employee_id, idempotency_key, action, step_id, note)
      VALUES (${input.leaveId}::uuid, ${input.actorEmployeeId}::uuid, ${input.idempotencyKey}::uuid, ${action}, ${input.stepId}, ${input.note})`;
    await tx.$executeRaw`UPDATE public.leave_requests SET status = ${status} WHERE id = ${input.leaveId}::uuid`;
    return { replayed: false, action, status };
  });
}
