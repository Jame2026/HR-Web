import { ConflictError } from '../../utils/http-error.js';
import { employeeDisplayName, resolveReviewerAccounts, type ReviewerSubject } from './approval-account-lookup.js';
import { flowSchema, findPendingApprovalStage, type ApprovalModule, type FlowSnapshot, type FlowStage } from './approval-policy.js';
import { findMatchingApprovalAssignment } from './approval-assignment-matching.js';
import { resolveStepReviewers } from './approval-reviewer-resolution.js';
import { notifyRequestCc } from './request-access.js';
import { getCcUserIdsBetweenSteps, notifyApprovalUsers } from './approval-notifications.js';
import type { ApprovalSummary, Tx } from './approval-flow.types.js';

/** One reviewer rule as shown on the create form: the step, its mode, the rule type and the people it resolved to. */
export type ReviewerRow = {
  number: number; mode: FlowStage['mode']; type: FlowStage['reviewers'][number]['type'];
  title?: string; people: { name: string; position?: string | null }[];
};

type ApprovalRequestInput = {
  module: ApprovalModule; employeeId: string | null; branchId: string | null; creator: string | null;
  businessUnit?: string | null; leaveDays?: number;
};

/**
 * Resolves the reviewers of one flow step. Rules below the leave-day minimum are skipped (leave only),
 * and a person matched by several rules of the step (e.g. supervisor and head are the same employee) is listed once.
 */
async function resolveFlowStep(
  tx: Tx, input: ApprovalRequestInput, step: FlowStage, stageNumber: number,
  subject: ReviewerSubject | null, excludedCreator: string | null,
) {
  const groups: FlowSnapshot['stages'][number]['groups'] = [];
  const rows: ReviewerRow[] = [];
  const unassigned: string[] = [];
  let excludedSelfOrCreator = false;
  const seenInStep = new Set<string>();
  for (const rule of step.reviewers) {
    if (input.module === 'leave' && input.leaveDays !== undefined && input.leaveDays < (rule.minimumLeaveDays ?? 0)) continue;
    // A supervisor may file a mission for a direct report and act on the assigned supervisor step.
    const creator = input.module === 'mission' && rule.type === 'supervisor' ? null : excludedCreator;
    const resolved = await resolveStepReviewers(tx, {
      stageNumber, rule, subject, branchId: input.branchId, creator, isCc: step.mode === 'CC',
    });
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

/** Explains why nobody can approve: the requester was the only approver, a supervisor/head is missing, or no step applies. */
function noApproverError(excludedSelfOrCreator: boolean, unassigned: Set<string>) {
  if (excludedSelfOrCreator) return new ConflictError('No eligible approver remains because you cannot approve your own request');
  if (unassigned.size) return new ConflictError(`No approver found: this employee has no ${[...unassigned].join(' or ')} assigned`);
  return new ConflictError('No approval step applies to this request');
}

/** Login ids allowed to follow and cancel the request: whoever filed it and the employee it is for. */
async function loadRequesterUserIds(tx: Tx, creator: string | null, subject: ReviewerSubject | null) {
  const subjectUserIds = subject ? (await resolveReviewerAccounts(tx, [subject]))[0].userIds : [];
  return [...new Set([...(creator ? [creator] : []), ...subjectUserIds])];
}

/**
 * Builds the frozen flow snapshot for a new request: resolves every step's reviewers and the requester accounts.
 * Returns null when no assignment matches; throws when nobody is left to approve.
 */
export async function prepareRequestApproval(tx: Tx, input: ApprovalRequestInput) {
  const match = await findMatchingApprovalAssignment(tx, input);
  if (!match) return null;
  const { assignment, subject } = match;
  const config = flowSchema.parse({ name: assignment.flow.name, steps: assignment.flow.steps, is_active: true });
  // Time Request: a supervisor who files for a member stays an approver. The employee themselves never does.
  const excludedCreator = input.module === 'time_request' ? null : input.creator;

  const stages: FlowSnapshot['stages'] = [];
  const reviewerRows: ReviewerRow[] = [];
  const unassigned = new Set<string>();
  let excludedSelfOrCreator = false;
  for (const [index, step] of config.steps.entries()) {
    const stageNumber = step.number ?? index + 1;
    const resolved = await resolveFlowStep(tx, input, step, stageNumber, subject, excludedCreator);
    if (resolved.groups.length) stages.push({ number: stageNumber, mode: step.mode, groups: resolved.groups });
    reviewerRows.push(...resolved.rows);
    resolved.unassigned.forEach(label => unassigned.add(label));
    excludedSelfOrCreator ||= resolved.excludedSelfOrCreator;
  }
  stages.sort((first, second) => first.number - second.number);
  const snapshot: FlowSnapshot = { name: config.name, stages, orderedCc: true };
  if (!findPendingApprovalStage(snapshot, [])) throw noApproverError(excludedSelfOrCreator, unassigned);

  return {
    flowId: assignment.flow_id, snapshot, reviewerRows: reviewerRows.sort((first, second) => first.number - second.number),
    requesterIds: await loadRequesterUserIds(tx, input.creator, subject),
    employeeId: input.employeeId, branchId: input.branchId, module: input.module,
    employeeName: subject ? employeeDisplayName(subject) : null,
  };
}

/** Result of prepareRequestApproval when a flow applies. */
export type PreparedRequestApproval = NonNullable<Awaited<ReturnType<typeof prepareRequestApproval>>>;

/** Saves a new approval instance from a prepared snapshot and notifies the first step's reviewers. */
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
  await notifyApprovalUsers(tx, instance, stage.userIds, summary.title, 'Approval required');
  const initialCc = getCcUserIdsBetweenSteps(prepared.snapshot, 0, prepared.snapshot.orderedCc ? stage.number : Infinity);
  await notifyApprovalUsers(tx, instance, initialCc.filter(id => !stage.userIds.includes(id)), summary.title, 'Submitted (CC)');
  await notifyRequestCc(tx, instance.module, requestId, instance.branch_id, 'Submitted', [...stage.userIds, ...initialCc, ...instance.requester_user_ids]);
  return instance;
}
