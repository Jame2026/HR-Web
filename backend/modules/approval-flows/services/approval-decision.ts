import type { approval_instances } from '@prisma/client';
import { ConflictError, ForbiddenError } from '../../../utils/http-error.js';
import { decisionSchema, findPendingApprovalStage, listOpenApprovalStages, snapshotSchema, type ApprovalModule, type FlowDecision, type FlowSnapshot } from '../policies/approval-policy.js';
import { notifyRequestCc } from './request-access.js';
import { describeApprovalRequest, getCcUserIdsBetweenSteps, notifyApprovalUsers } from './approval-notifications.js';
import type { Actor, Tx } from '../types/approval-flow.types.js';

export function findRequestApproval(tx: Tx, module: ApprovalModule, requestId: string) {
  return tx.approval_instances.findUnique({ where: { module_request_id: { module, request_id: requestId } } });
}

export function readApprovalState(instance: Pick<approval_instances, 'flow_snapshot' | 'decisions' | 'status'>) {
  const snapshot = snapshotSchema.parse(instance.flow_snapshot);
  const decisions = decisionSchema.array().parse(instance.decisions);
  return { snapshot, decisions, stage: instance.status === 'pending' ? findPendingApprovalStage(snapshot, decisions) : null };
}

type DecisionAction = 'approve' | 'reject' | 'cancel';
export type CancelMode = 'requester' | 'reviewerVoid' | 'managerVoid';
export interface AdministratorOverride { name: string }
type PendingStage = NonNullable<ReturnType<typeof findPendingApprovalStage>>;

async function authorizeDecision(
  tx: Tx, instance: approval_instances, actor: Actor, snapshot: FlowSnapshot,
  stage: PendingStage, action: DecisionAction, cancelMode: CancelMode,
  administrator?: AdministratorOverride,
) {
  const role = getApprovalDecisionRole(instance, snapshot, stage, actor);
  if (administrator && (action !== 'cancel' || cancelMode !== 'requester')) {
    if (instance.module !== 'leave' || (actor.employeeId && actor.employeeId === instance.employee_id)) {
      throw new ForbiddenError('You cannot decide this approval step');
    }
    return role;
  }
  const reviewerVoid = action === 'cancel' && cancelMode === 'reviewerVoid';
  const managerVoid = action === 'cancel' && cancelMode === 'managerVoid';
  if (action === 'cancel' && cancelMode === 'requester') {
    if (!instance.requester_user_ids.includes(actor.userId)) throw new ForbiddenError('Only the requester can cancel this approval');
  } else {
    const allowed = managerVoid ? instance.module === 'leave' && Boolean(actor.employeeId) && actor.employeeId !== instance.employee_id : Boolean(role);
    if (!allowed || (reviewerVoid && !['time_request', 'overtime', 'mission', 'leave'].includes(instance.module))) {
      throw new ForbiddenError('You cannot decide this approval step');
    }
    const active = await tx.employees.findFirst({ where: { id: actor.employeeId!, deleted_at: null, status: 'active' }, select: { id: true } });
    if (!active) throw new ForbiddenError('An active employee account is required');
  }
  return role;
}

interface DecisionNotice {
  snapshot: FlowSnapshot;
  stage: PendingStage;
  next: PendingStage | null;
  status: string;
  action: DecisionAction;
  actor: Actor;
  remark: string;
  byCc: boolean;
  reviewerVoid: boolean;
}

async function notifyDecision(tx: Tx, instance: approval_instances, notice: DecisionNotice) {
  const { snapshot, stage, next, status, action, actor, remark, byCc, reviewerVoid } = notice;
  if (next) {
    if (snapshot.parallel || next.number === stage.number) return;
    if (snapshot.orderedCc) {
      const ccReached = getCcUserIdsBetweenSteps(snapshot, stage.number, next.number);
      await notifyApprovalUsers(tx, instance, ccReached, describeApprovalRequest(instance, snapshot.name), 'Step reached (CC)');
    }
    return notifyApprovalUsers(tx, instance, next.userIds, describeApprovalRequest(instance, snapshot.name), 'Approval required');
  }
  const message = remark || snapshot.name;
  const finalCc = getCcUserIdsBetweenSteps(snapshot, 0, snapshot.orderedCc && !snapshot.parallel && action !== 'approve' && !byCc ? stage.number : Infinity);
  const closedByOther = byCc || (snapshot.parallel && action !== 'approve') || (action === 'cancel' && !instance.requester_user_ids.includes(actor.userId));
  const waitingApprovers = closedByOther ? stage.userIds.filter(id => id !== actor.userId) : [];
  const recipients = [...instance.requester_user_ids, ...finalCc, ...waitingApprovers];
  await notifyRequestCc(tx, instance.module, instance.request_id, instance.branch_id, reviewerVoid ? 'voided' : status, [...recipients, actor.userId]);
  await notifyApprovalUsers(tx, instance, recipients, message, reviewerVoid ? 'Voided' : status[0].toUpperCase() + status.slice(1));
}

export async function recordApprovalDecision(
  tx: Tx, instance: approval_instances, actor: Actor, action: DecisionAction, remark: string, cancelMode: CancelMode = 'requester',
  administrator?: AdministratorOverride,
) {
  const { snapshot, decisions, stage } = readApprovalState(instance);
  if (!stage) throw new ConflictError('This approval request is no longer pending');
  const reviewerVoid = action === 'cancel' && cancelMode !== 'requester';
  const role = await authorizeDecision(tx, instance, actor, snapshot, stage, action, cancelMode, administrator);
  const byAdministrator = Boolean(administrator) && !role && action !== 'cancel';
  const byCc = action !== 'cancel' && role === 'cc';
  const ownSteps = role === 'step' ? findActorOpenSteps(snapshot, stage, decisions, actor) : [];
  const step = byCc ? findActorCcStepNumber(snapshot, actor)! : ownSteps[0] ?? stage.number;
  const now = new Date();
  const decidedSteps = action === 'approve' && ownSteps.length ? ownSteps : [step];
  const nextDecisions = [...decisions, ...decidedSteps.map(number => ({
    step: number, userId: actor.userId, employeeId: actor.employeeId, action, remark, at: now.toISOString(),
    ...(administrator && !role && { name: administrator.name }),
  }))];
  const next = action === 'approve' && !byCc && !byAdministrator ? findPendingApprovalStage(snapshot, nextDecisions) : null;
  const finalStatuses = { approve: 'approved', reject: 'rejected', cancel: 'cancelled' } as const;
  const status = next ? 'pending' : finalStatuses[action];
  const saved = await tx.approval_instances.updateMany({
    where: { id: instance.id, version: instance.version, status: 'pending' },
    data: { current_step: next?.number ?? null, status, decisions: nextDecisions, version: { increment: 1 }, completed_at: next ? null : now },
  });
  if (!saved.count) throw new ConflictError('The approval changed. Refresh and try again.');
  await notifyDecision(tx, instance, { snapshot, stage, next, status, action, actor, remark, byCc: byCc || byAdministrator, reviewerVoid });
  return { status, step, nextStep: next?.number ?? null, at: now, decisions: nextDecisions, byCc } as const;
}

const CC_DECIDES_MODULES: ReadonlySet<string> = new Set(['time_request', 'mission', 'leave']);

export function getApprovalDecisionRole(
  instance: Pick<approval_instances, 'module' | 'employee_id'>, snapshot: FlowSnapshot,
  stage: { steps: number[]; userIds: string[] } | null, actor: Actor,
): 'step' | 'cc' | null {
  if (!stage || !actor.employeeId || actor.employeeId === instance.employee_id) return null;
  if (stage.userIds.includes(actor.userId) && stage.steps.some(number => isActorReviewerOnStep(snapshot, number, actor))) return 'step';
  if (CC_DECIDES_MODULES.has(instance.module) && findActorCcStepNumber(snapshot, actor) !== null) return 'cc';
  return null;
}

function findActorOpenSteps(snapshot: FlowSnapshot, stage: PendingStage, decisions: FlowDecision[], actor: Actor) {
  return listOpenApprovalStages(snapshot, decisions)
    .filter(open => stage.steps.includes(open.number) && open.groups.some(group =>
      group.some(person => person.employeeId === actor.employeeId && person.userIds.includes(actor.userId))))
    .map(open => open.number);
}

function findActorCcStepNumber(snapshot: FlowSnapshot, actor: Actor) {
  return snapshot.stages.find(stage => stage.mode === 'CC' && stage.groups.some(group =>
    group.some(person => person.employeeId === actor.employeeId && person.userIds.includes(actor.userId))))?.number ?? null;
}

function isActorReviewerOnStep(snapshot: FlowSnapshot, number: number, actor: Actor) {
  return snapshot.stages.find(stage => stage.number === number)?.groups.some(group =>
    group.some(person => person.employeeId === actor.employeeId && person.userIds.includes(actor.userId)));
}

export type ApprovalResult = Awaited<ReturnType<typeof recordApprovalDecision>>;
