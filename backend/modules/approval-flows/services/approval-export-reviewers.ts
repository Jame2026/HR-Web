import { readApprovalState } from './approval-decision.js';
import type { FlowSnapshot } from '../policies/approval-policy.js';

type Person = FlowSnapshot['stages'][number]['groups'][number][number];
type ReportingLine = { reports_to: string | null; head_of_department_id: string | null; line_manager: string | null; head_of_department: string | null } | undefined;
type PendingStage = ReturnType<typeof readApprovalState>['stage'];

function reviewerRole(person: Person, subject: ReportingLine) {
  if (person.reviewerType === 'supervisor' || person.reviewerType === 'department_head') return person.reviewerType;
  const supervisor = subject?.reports_to ? subject.reports_to === person.employeeId : subject?.line_manager === person.name;
  if (supervisor) return 'supervisor';
  const head = subject?.head_of_department_id ? subject.head_of_department_id === person.employeeId : subject?.head_of_department === person.name;
  return head ? 'department_head' : undefined;
}

function pendingStatus(person: Person, step: number, stage: PendingStage) {
  if (stage?.steps.includes(step) && person.userIds.some(id => stage.userIds.includes(id))) return 'Pending';
  return stage && stage.number < step ? 'Not started' : 'Skipped';
}

function ccStatus(step: number, cutoff: number, stage: PendingStage) {
  if (step < cutoff) return 'Notified';
  return stage ? 'Will be notified' : 'Skipped';
}

type ExportReviewer = {
  name: string;
  status: string;
  requestedAt: Date;
  actionAt?: string;
  reason?: string;
};

type ExportApprovals = { supervisor: ExportReviewer[]; department_head: ExportReviewer[]; cc?: ExportReviewer[] };

function ccCutoff(snapshot: FlowSnapshot, lastStep: number | null | undefined, status: string, stage: PendingStage) {
  if (!snapshot.orderedCc || snapshot.parallel || status === 'approved') return Infinity;
  if (snapshot.stages.some(step => step.mode === 'CC' && step.number === lastStep)) return Infinity;
  return stage?.number ?? lastStep ?? 0;
}

export function exportApprovalReviewers(
  approval: Parameters<typeof readApprovalState>[0] & { created_at: Date; module: string },
  subject: ReportingLine,
  canReadReasons: boolean,
) {
  const { snapshot, decisions, stage } = readApprovalState(approval);
  const decisionByReviewer = new Map(decisions.map(decision => [`${decision.step}:${decision.employeeId}`, decision]));
  const reviewers: ExportApprovals = { supervisor: [], department_head: [] };
  const ccBefore = ccCutoff(snapshot, decisions.at(-1)?.step, approval.status, stage);
  for (const step of snapshot.stages) {
    for (const person of step.groups.flat()) {
      const decision = decisionByReviewer.get(`${step.number}:${person.employeeId}`);
      const decisionStatus = decision && { approve: 'Approved', reject: 'Rejected', cancel: 'Voided' }[decision.action];
      const review = {
        name: person.name,
        requestedAt: approval.created_at,
        actionAt: decision?.at,
        reason: canReadReasons ? decision?.remark : undefined,
      };
      if (step.mode === 'CC') {
        reviewers.cc ??= [];
        reviewers.cc.push({ ...review, status: decisionStatus ?? ccStatus(step.number, ccBefore, stage) });
        continue;
      }
      const role = reviewerRole(person, subject);
      if (role) reviewers[role].push({ ...review, status: decisionStatus ?? pendingStatus(person, step.number, stage) });
    }
  }
  return reviewers;
}
