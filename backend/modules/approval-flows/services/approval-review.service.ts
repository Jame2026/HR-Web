import type { approval_instances } from '@prisma/client';
import type { FlowDecision, FlowSnapshot } from '../policies/approval-policy.js';
import { getApprovalDecisionRole, readApprovalState } from './approval-decision.js';
import type { PreparedRequestApproval } from './approval-request-start.js';
import type { Actor, Tx } from '../types/approval-flow.types.js';

export function canUserViewApproval(instance: approval_instances, userId: string) {
  return instance.participant_user_ids.includes(userId) || instance.requester_user_ids.includes(userId);
}

async function selectReviewerProfiles(db: Tx, stages: FlowSnapshot['stages']) {
  const people = stages.flatMap(stage => stage.groups.flat());
  const ids = [...new Set(people.map(person => person.employeeId))];
  const employees = await db.employees.findMany({
    where: { id: { in: ids }, deleted_at: null },
    select: { id: true, avatar_url: true, position: true, division: true, department: true },
  });
  const profiles = new Map(employees.map(employee => [employee.id, employee]));
  return stages.flatMap(stage => {
    const reviewers = new Map(stage.groups.flat().map(person => [person.employeeId, person]));
    return [...reviewers.values()].map(person => {
      const profile = profiles.get(person.employeeId);
      return {
        step: stage.number, name: person.name, avatar_url: profile?.avatar_url, position: profile?.position,
        division: profile?.division, department: profile?.department,
      };
    });
  });
}

export async function loadReviewerProfiles(db: Tx, instance: approval_instances) {
  const { snapshot } = readApprovalState(instance);
  return selectReviewerProfiles(db, snapshot.stages);
}

export function loadPreviewReviewerProfiles(db: Tx, snapshot: FlowSnapshot) {
  return selectReviewerProfiles(db, snapshot.stages);
}

function serializeSnapshotStages(stages: FlowSnapshot['stages']) {
  return stages.map(item => ({
    number: item.number,
    mode: item.mode,
    reviewers: [...new Set(item.groups.flatMap(group => group.map(person => person.name)))],
    groups: item.groups.map(group => [...new Set(group.map(person => person.name))]),
  }));
}

function deciderName(snapshot: FlowSnapshot, { employeeId, name }: FlowDecision) {
  return name || snapshot.stages.flatMap(stage => stage.groups.flat()).find(person => person.employeeId === employeeId)?.name || 'Requester';
}

export function buildApprovalPreview(prepared: PreparedRequestApproval) {
  return {
    name: prepared.snapshot.name,
    stages: serializeSnapshotStages(prepared.snapshot.stages),
    reviewerRows: prepared.reviewerRows,
  };
}

export function buildApprovalProgress(instance: approval_instances) {
  const { snapshot, decisions, stage } = readApprovalState(instance);
  return {
    status: instance.status,
    name: snapshot.name,
    currentStep: stage?.number ?? null,
    stages: serializeSnapshotStages(snapshot.stages),
    decisions: decisions.map(decision => ({
      step: decision.step, action: decision.action, at: decision.at,
      reviewer: deciderName(snapshot, decision),
    })),
  };
}

export function buildApprovalReview(instance: approval_instances, actor: Actor) {
  const { snapshot, decisions, stage } = readApprovalState(instance);
  return {
    id: instance.id, module: instance.module, requestId: instance.request_id, status: instance.status,
    summary: instance.request_summary, name: snapshot.name, currentStep: stage?.number ?? null, openSteps: stage?.steps ?? [],
    stages: serializeSnapshotStages(snapshot.stages),
    decisions: decisions.map(decision => ({
      step: decision.step, action: decision.action, remark: decision.remark, at: decision.at,
      reviewer: deciderName(snapshot, decision),
    })),
    canDecide: getApprovalDecisionRole(instance, snapshot, stage, actor) !== null,
    canCancel: Boolean(stage && instance.requester_user_ids.includes(actor.userId)),
    version: instance.version,
  };
}
