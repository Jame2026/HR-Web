import type { approval_instances } from '@prisma/client';
import { ConflictError, ForbiddenError } from '../../utils/http-error.js';
import { decisionSchema, findPendingApprovalStage, snapshotSchema, type ApprovalModule, type FlowSnapshot } from './approval-policy.js';
import { notifyRequestCc } from './request-access.js';
import { getCcUserIdsBetweenSteps, notifyApprovalUsers } from './approval-notifications.js';
import type { Actor, Tx } from './approval-flow.types.js';

/** The approval instance for a module's request, or null. */
export function findRequestApproval(tx: Tx, module: ApprovalModule, requestId: string) {
  return tx.approval_instances.findUnique({ where: { module_request_id: { module, request_id: requestId } } });
}

/** Parses the stored snapshot and decisions, and works out the stage that is waiting now (null once finished). */
export function readApprovalState(instance: Pick<approval_instances, 'flow_snapshot' | 'decisions' | 'status'>) {
  const snapshot = snapshotSchema.parse(instance.flow_snapshot);
  const decisions = decisionSchema.array().parse(instance.decisions);
  return { snapshot, decisions, stage: instance.status === 'pending' ? findPendingApprovalStage(snapshot, decisions) : null };
}

/**
 * Records an approve, reject or cancel decision with optimistic locking, moves the flow on, and notifies
 * the next reviewers, CCs or requester. A CC decision (Time Request, Mission) is final.
 */
export async function recordApprovalDecision(
  tx: Tx, instance: approval_instances, actor: Actor, action: 'approve' | 'reject' | 'cancel', remark: string, cancelMode: 'requester' | 'reviewerVoid' = 'requester',
) {
  const { snapshot, decisions, stage } = readApprovalState(instance);
  if (!stage) throw new ConflictError('This approval request is no longer pending');
  const reviewerVoid = action === 'cancel' && cancelMode === 'reviewerVoid';
  const role = getApprovalDecisionRole(instance, snapshot, stage, actor);
  if (action === 'cancel' && !reviewerVoid) {
    if (!instance.requester_user_ids.includes(actor.userId)) throw new ForbiddenError('Only the requester can cancel this approval');
  } else {
    if (!role || (reviewerVoid && !['time_request', 'overtime'].includes(instance.module))) {
      throw new ForbiddenError('You cannot decide this approval step');
    }
    const active = await tx.employees.findFirst({ where: { id: actor.employeeId!, deleted_at: null, status: 'active' }, select: { id: true } });
    if (!active) throw new ForbiddenError('An active employee account is required');
  }
  const byCc = action !== 'cancel' && role === 'cc';
  const step = byCc ? findActorCcStepNumber(snapshot, actor)! : stage.number;
  const now = new Date();
  const nextDecisions = [...decisions, { step, userId: actor.userId, employeeId: actor.employeeId, action, remark, at: now.toISOString() }];
  // A CC decision is final: the remaining approval steps are skipped, even for AND flows.
  const next = action === 'approve' && !byCc ? findPendingApprovalStage(snapshot, nextDecisions) : null;
  const finalStatuses = { approve: 'approved', reject: 'rejected', cancel: 'cancelled' } as const;
  const status = next ? 'pending' : finalStatuses[action];
  const saved = await tx.approval_instances.updateMany({
    where: { id: instance.id, version: instance.version, status: 'pending' },
    data: { current_step: next?.number ?? null, status, decisions: nextDecisions, version: { increment: 1 }, completed_at: next ? null : now },
  });
  if (!saved.count) throw new ConflictError('The approval changed. Refresh and try again.');
  const message = status === 'pending' ? snapshot.name : remark || snapshot.name;
  if (next && next.number !== stage.number) {
    if (snapshot.orderedCc) {
      const ccReached = getCcUserIdsBetweenSteps(snapshot, stage.number, next.number);
      await notifyApprovalUsers(tx, instance, ccReached, message, 'Step reached (CC)');
    }
    await notifyApprovalUsers(tx, instance, next.userIds, message, 'Approval required');
  }
  if (!next) {
    const finalCc = getCcUserIdsBetweenSteps(snapshot, 0, snapshot.orderedCc && action !== 'approve' && !byCc ? stage.number : Infinity);
    // Tell the waiting approvers when someone else (a CC, or a void by a reviewer) closes the request.
    const closedByOther = byCc || (action === 'cancel' && !instance.requester_user_ids.includes(actor.userId));
    const waitingApprovers = closedByOther ? stage.userIds.filter(id => id !== actor.userId) : [];
    const recipients = [...instance.requester_user_ids, ...finalCc, ...waitingApprovers];
    await notifyRequestCc(tx, instance.module, instance.request_id, instance.branch_id, reviewerVoid ? 'voided' : status, [...recipients, actor.userId]);
    await notifyApprovalUsers(tx, instance, recipients, message, reviewerVoid ? 'Voided' : status[0].toUpperCase() + status.slice(1));
  }
  return { status, step, nextStep: next?.number ?? null, at: now, decisions: nextDecisions, byCc } as const;
}

/** Modules where a CC reviewer may approve or reject too; their decision ends the flow. */
const CC_DECIDES_MODULES: ReadonlySet<string> = new Set(['time_request', 'mission']);

/**
 * Who may approve or reject now: 'step' for an approver of the waiting step; for Time Requests and Missions,
 * 'cc' for a CC reviewer, whose decision ends the flow. Never the employee the request is for.
 */
export function getApprovalDecisionRole(
  instance: Pick<approval_instances, 'module' | 'employee_id'>, snapshot: FlowSnapshot,
  stage: { number: number; userIds: string[] } | null, actor: Actor,
): 'step' | 'cc' | null {
  if (!stage || !actor.employeeId || actor.employeeId === instance.employee_id) return null;
  if (stage.userIds.includes(actor.userId) && isActorReviewerOnStep(snapshot, stage.number, actor)) return 'step';
  if (CC_DECIDES_MODULES.has(instance.module) && findActorCcStepNumber(snapshot, actor) !== null) return 'cc';
  return null;
}

/** Number of the CC stage the actor belongs to, or null. */
function findActorCcStepNumber(snapshot: FlowSnapshot, actor: Actor) {
  return snapshot.stages.find(stage => stage.mode === 'CC' && stage.groups.some(group =>
    group.some(person => person.employeeId === actor.employeeId && person.userIds.includes(actor.userId))))?.number ?? null;
}

/** True when the actor is a reviewer on the given stage. */
function isActorReviewerOnStep(snapshot: FlowSnapshot, number: number, actor: Actor) {
  return snapshot.stages.find(stage => stage.number === number)?.groups.some(group =>
    group.some(person => person.employeeId === actor.employeeId && person.userIds.includes(actor.userId)));
}

export type ApprovalResult = Awaited<ReturnType<typeof recordApprovalDecision>>;
