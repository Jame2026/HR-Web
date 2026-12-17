import type { approval_instances } from '@prisma/client';
import type { FlowSnapshot } from './approval-policy.js';
import { getApprovalDecisionRole, readApprovalState } from './approval-decision.js';
import type { PreparedRequestApproval } from './approval-request-start.js';
import type { Actor } from './approval-flow.types.js';

/** True when the user is a reviewer, CC or requester on this approval. */
export function canUserViewApproval(instance: approval_instances, userId: string) {
  return instance.participant_user_ids.includes(userId) || instance.requester_user_ids.includes(userId);
}

/** Turns snapshot stages into the API shape: unique reviewer names per stage and per OR group. */
function serializeSnapshotStages(stages: FlowSnapshot['stages']) {
  return stages.map(item => ({
    number: item.number,
    mode: item.mode,
    reviewers: [...new Set(item.groups.flatMap(group => group.map(person => person.name)))],
    groups: item.groups.map(group => [...new Set(group.map(person => person.name))]),
  }));
}

/** Name of the reviewer who made a decision, or "Requester" when they are not in the flow (a cancel). */
function deciderName(snapshot: FlowSnapshot, employeeId: string | null) {
  return snapshot.stages.flatMap(stage => stage.groups.flat()).find(person => person.employeeId === employeeId)?.name || 'Requester';
}

/** What the create form shows before submitting: the flow name, its steps and the reviewer rows. */
export function buildApprovalPreview(prepared: PreparedRequestApproval) {
  return {
    name: prepared.snapshot.name,
    stages: serializeSnapshotStages(prepared.snapshot.stages),
    reviewerRows: prepared.reviewerRows,
  };
}

/** The saved approval steps and their progress for a member of the underlying request. */
export function buildApprovalProgress(instance: approval_instances) {
  const { snapshot, decisions, stage } = readApprovalState(instance);
  return {
    status: instance.status,
    name: snapshot.name,
    currentStep: stage?.number ?? null,
    stages: serializeSnapshotStages(snapshot.stages),
    decisions: decisions.map(decision => ({
      step: decision.step, action: decision.action, at: decision.at,
      reviewer: deciderName(snapshot, decision.employeeId),
    })),
  };
}

/** The review page data for one approval, including whether this user can decide or cancel now. */
export function buildApprovalReview(instance: approval_instances, actor: Actor) {
  const { snapshot, decisions, stage } = readApprovalState(instance);
  return {
    id: instance.id, module: instance.module, requestId: instance.request_id, status: instance.status,
    summary: instance.request_summary, name: snapshot.name, currentStep: stage?.number ?? null,
    stages: serializeSnapshotStages(snapshot.stages),
    decisions: decisions.map(decision => ({
      step: decision.step, action: decision.action, remark: decision.remark, at: decision.at,
      reviewer: deciderName(snapshot, decision.employeeId),
    })),
    canDecide: getApprovalDecisionRole(instance, snapshot, stage, actor) !== null,
    canCancel: Boolean(stage && instance.requester_user_ids.includes(actor.userId)),
    version: instance.version,
  };
}
