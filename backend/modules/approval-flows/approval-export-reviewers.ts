import { readApprovalState } from './approval-decision.js';

type ExportReviewer = {
  name: string;
  status: string;
  requestedAt: Date;
  actionAt?: string;
  reason?: string;
};

type ExportApprovals = { supervisor: ExportReviewer[]; department_head: ExportReviewer[]; cc?: ExportReviewer[] };

export function exportApprovalReviewers(
  approval: Parameters<typeof readApprovalState>[0] & { created_at: Date; module: string },
  subject: { reports_to: string | null; head_of_department_id: string | null; line_manager: string | null; head_of_department: string | null } | undefined,
  canReadReasons: boolean,
) {
  const { snapshot, decisions, stage } = readApprovalState(approval);
  const decisionByReviewer = new Map(decisions.map(decision => [`${decision.step}:${decision.employeeId}`, decision]));
  const reviewers: ExportApprovals = { supervisor: [], department_head: [] };
  const lastStep = decisions.at(-1)?.step;
  const decidedByCc = snapshot.stages.some(step => step.mode === 'CC' && step.number === lastStep);
  // Ordered flows stop before later CC steps on rejection or cancellation by a regular reviewer.
  const ccBefore = snapshot.orderedCc && approval.status !== 'approved' && !decidedByCc
    ? stage?.number ?? lastStep ?? 0
    : Infinity;
  for (const step of snapshot.stages) {
    if (step.mode === 'CC' && approval.module !== 'time_request') continue;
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
        const notification = step.number < ccBefore ? 'Notified' : stage ? 'Will be notified' : 'Skipped';
        reviewers.cc ??= [];
        reviewers.cc.push({ ...review, status: decisionStatus ?? notification });
        continue;
      }
      // Older snapshots saved the person without the rule that selected them.
      const useReportingLine = !person.reviewerType || (approval.module === 'time_request' &&
        (person.reviewerType === 'employee' || person.reviewerType === 'role'));
      const role = useReportingLine ? (
        (subject?.reports_to ? subject.reports_to === person.employeeId : subject?.line_manager === person.name) ? 'supervisor'
          : (subject?.head_of_department_id ? subject.head_of_department_id === person.employeeId : subject?.head_of_department === person.name)
            ? 'department_head' : undefined
      ) : person.reviewerType;
      if (role !== 'supervisor' && role !== 'department_head') continue;

      const waiting = stage?.number === step.number && person.userIds.some(id => stage.userIds.includes(id));
      const status = waiting ? 'Pending' : stage && stage.number < step.number ? 'Not started' : 'Skipped';
      reviewers[role].push({ ...review, status: decisionStatus ?? status });
    }
  }
  return reviewers;
}
