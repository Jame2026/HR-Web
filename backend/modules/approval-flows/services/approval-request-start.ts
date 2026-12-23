import { ConflictError } from '../../../utils/http-error.js';
import { employeeDisplayName, resolveReviewerAccounts, type ReviewerSubject } from '../repositories/approval-account-lookup.js';
import { flowSchema, findPendingApprovalStage, type ApprovalModule, type FlowSnapshot, type FlowStage } from '../policies/approval-policy.js';
import { findMatchingApprovalAssignment } from './approval-assignment-matching.js';
import { resolveStepReviewers } from './approval-reviewer-resolution.js';
import { notifyRequestCc } from './request-access.js';
import { describeApprovalRequest, getCcUserIdsBetweenSteps, notifyApprovalUsers } from './approval-notifications.js';
import type { ApprovalSummary, Tx } from '../types/approval-flow.types.js';

export type ReviewerRow = {
  number: number; mode: FlowStage['mode']; type: FlowStage['reviewers'][number]['type'];
  title?: string; people: { name: string; position?: string | null }[];
};

type ApprovalRequestInput = {
  module: ApprovalModule; employeeId: string | null; branchId: string | null; creator: string | null;
  businessUnit?: string | null; leaveDays?: number;
};

async function resolveFlowStep(
  tx: Tx, input: ApprovalRequestInput, step: FlowStage, stageNumber: number,
  subject: ReviewerSubject | null, excludedCreator: string | null,
) {
  const groups: FlowSnapshot['stages'][number]['groups'] = [];
  const rows: ReviewerRow[] = [];
  const unassigned: string[] = [];
  let excludedSelfOrCreator = false;
  const seenInStep = new Set<string>();
  const rules = step.reviewers.filter(rule =>
    !(input.module === 'leave' && input.leaveDays !== undefined && input.leaveDays < (rule.minimumLeaveDays ?? 0)));
  const resolvedRules = await Promise.all(rules.map(rule => {
    const creator = input.module === 'mission' && rule.type === 'supervisor' ? null : excludedCreator;
    return resolveStepReviewers(tx, {
      stageNumber, rule, subject, branchId: input.branchId, creator, isCc: step.mode === 'CC',
    });
  }));
  for (const [index, rule] of rules.entries()) {
    const resolved = resolvedRules[index];
    if (resolved.excludedSelfOrCreator) excludedSelfOrCreator = true;
    if (resolved.unassigned) unassigned.push(resolved.unassigned);
    const people = resolved.people.filter(person => !seenInStep.has(person.employeeId));
    people.forEach(person => seenInStep.add(person.employeeId));
    if (!people.length) continue;
    groups.push(people.map(({ employeeId, name, userIds }) => ({
      employeeId, name, userIds,
      ...((input.module === 'mission' || input.module === 'time_request') && { reviewerType: rule.type }),
    })));
    rows.push({ number: stageNumber, mode: step.mode, type: rule.type, title: rule.title, people: people.map(({ name, position }) => ({ name, position })) });
  }
  return { groups, rows, unassigned, excludedSelfOrCreator };
}

function noApproverError(excludedSelfOrCreator: boolean, unassigned: Set<string>) {
  if (excludedSelfOrCreator) return new ConflictError('No eligible approver remains because you cannot approve your own request');
  if (unassigned.size) return new ConflictError(`No approver found: this employee has no ${[...unassigned].join(' or ')} assigned`);
  return new ConflictError('No approval step applies to this request');
}

async function loadRequesterUserIds(tx: Tx, creator: string | null, subject: ReviewerSubject | null) {
  const subjectUserIds = subject ? (await resolveReviewerAccounts(tx, [subject]))[0].userIds : [];
  return [...new Set([...(creator ? [creator] : []), ...subjectUserIds])];
}

export async function prepareRequestApproval(tx: Tx, request: Omit<ApprovalRequestInput, 'branchId'> & { branchId?: string | null }) {
  const match = await findMatchingApprovalAssignment(tx, request);
  if (!match) return null;
  const { assignment, subject } = match;
  const input: ApprovalRequestInput = { ...request, branchId: request.branchId === undefined ? subject?.branch_id ?? null : request.branchId };
  const config = flowSchema.parse({ name: assignment.flow.name, steps: assignment.flow.steps, is_active: true });
  const excludedCreator = input.module === 'time_request' ? null : input.creator;

  const stages: FlowSnapshot['stages'] = [];
  const reviewerRows: ReviewerRow[] = [];
  const unassigned = new Set<string>();
  let excludedSelfOrCreator = false;
  const [requesterIds, resolvedSteps] = await Promise.all([
    loadRequesterUserIds(tx, input.creator, subject),
    Promise.all(config.steps.map((step, index) =>
      resolveFlowStep(tx, input, step, step.number ?? index + 1, subject, excludedCreator))),
  ]);
  for (const [index, step] of config.steps.entries()) {
    const stageNumber = step.number ?? index + 1;
    const resolved = resolvedSteps[index];
    if (resolved.groups.length) stages.push({ number: stageNumber, mode: step.mode, groups: resolved.groups });
    reviewerRows.push(...resolved.rows);
    resolved.unassigned.forEach(label => unassigned.add(label));
    excludedSelfOrCreator ||= resolved.excludedSelfOrCreator;
  }
  stages.sort((first, second) => first.number - second.number);
  const snapshot: FlowSnapshot = { name: config.name, stages, orderedCc: true, ...(input.module === 'leave' && { parallel: true }) };
  if (!findPendingApprovalStage(snapshot, [])) throw noApproverError(excludedSelfOrCreator, unassigned);

  return {
    flowId: assignment.flow_id, snapshot, reviewerRows: reviewerRows.sort((first, second) => first.number - second.number),
    requesterIds,
    employeeId: input.employeeId, branchId: input.branchId, module: input.module,
    employeeName: subject ? employeeDisplayName(subject) : null,
  };
}

export type PreparedRequestApproval = NonNullable<Awaited<ReturnType<typeof prepareRequestApproval>>>;

export async function startRequestApproval(tx: Tx, prepared: PreparedRequestApproval, requestId: string, summary: ApprovalSummary) {
  const stage = findPendingApprovalStage(prepared.snapshot, []);
  if (!stage) throw new ConflictError('No approval step applies to this request');
  const instance = await tx.approval_instances.create({ data: {
    flow_id: prepared.flowId, module: prepared.module, request_id: requestId,
    employee_id: prepared.employeeId, branch_id: prepared.branchId, requester_user_ids: prepared.requesterIds,
    participant_user_ids: [...new Set(prepared.snapshot.stages.flatMap(item => item.groups.flatMap(group => group.flatMap(person => person.userIds))))],
    flow_snapshot: prepared.snapshot, current_step: stage.number,
    request_summary: { ...summary, ...(prepared.employeeName ? { employeeName: prepared.employeeName } : {}) },
  } });
  const message = describeApprovalRequest(instance, summary.title);
  await notifyApprovalUsers(tx, instance, stage.userIds, message, 'Approval required');
  const initialCc = getCcUserIdsBetweenSteps(prepared.snapshot, 0, prepared.snapshot.orderedCc && !prepared.snapshot.parallel ? stage.number : Infinity);
  await notifyApprovalUsers(tx, instance, initialCc.filter(id => !stage.userIds.includes(id)), message, 'Submitted (CC)');
  await notifyRequestCc(tx, instance.module, requestId, instance.branch_id, 'Submitted', [...stage.userIds, ...initialCc, ...instance.requester_user_ids]);
  return instance;
}
