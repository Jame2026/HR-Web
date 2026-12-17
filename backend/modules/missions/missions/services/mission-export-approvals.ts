import type { Tx } from '../../../approval-flows/approval-flow.types.js';
import { readApprovalState } from '../../../approval-flows/approval-decision.js';
import { canUserViewApproval } from '../../../approval-flows/approval-review.service.js';

type ExportReviewer = {
  name: string;
  status: string;
  requestedAt: Date;
  actionAt?: string;
  reason?: string;
};

type ExportApprovals = { supervisor: ExportReviewer[]; department_head: ExportReviewer[] };
type ExportMission = { id: string; employee_id: string };

export async function loadMissionExportApprovals(
  db: Tx,
  missions: ExportMission[],
  leads: Map<string, string>,
  user: { userId: string; employeeId: string | null; isSuperAdmin: boolean },
) {
  const result = new Map<string, ExportApprovals>();
  if (!missions.length) return result;

  const requestIds = [...new Set(missions.map(mission => leads.get(mission.id) ?? mission.id))];
  const approvals = await db.approval_instances.findMany({ where: { module: 'mission', request_id: { in: requestIds } } });
  const byRequest = new Map(approvals.map(approval => [approval.request_id, approval]));
  const subjectIds = [...new Set(approvals.flatMap(approval => approval.employee_id ? [approval.employee_id] : []))];
  const subjects = subjectIds.length ? await db.employees.findMany({
    where: { id: { in: subjectIds } },
    select: { id: true, reports_to: true, head_of_department_id: true, line_manager: true, head_of_department: true },
  }) : [];
  const bySubject = new Map(subjects.map(subject => [subject.id, subject]));

  for (const mission of missions) {
    const approval = byRequest.get(leads.get(mission.id) ?? mission.id);
    if (!approval) continue;
    const canReadReasons = user.isSuperAdmin || canUserViewApproval(approval, user.userId);
    if (!canReadReasons && user.employeeId !== mission.employee_id) continue;

    const subject = approval.employee_id ? bySubject.get(approval.employee_id) : undefined;
    const { snapshot, decisions, stage } = readApprovalState(approval);
    const decisionByReviewer = new Map(decisions.map(decision => [`${decision.step}:${decision.employeeId}`, decision]));
    const reviewers: ExportApprovals = { supervisor: [], department_head: [] };
    for (const step of snapshot.stages) {
      if (step.mode === 'CC') continue;
      for (const person of step.groups.flat()) {
        // Older snapshots saved the person without the rule that selected them.
        const role = person.reviewerType ?? (
          (subject?.reports_to ? subject.reports_to === person.employeeId : subject?.line_manager === person.name) ? 'supervisor'
            : (subject?.head_of_department_id ? subject.head_of_department_id === person.employeeId : subject?.head_of_department === person.name)
              ? 'department_head' : undefined
        );
        if (role !== 'supervisor' && role !== 'department_head') continue;

        const decision = decisionByReviewer.get(`${step.number}:${person.employeeId}`);
        const status = decision
          ? { approve: 'Approved', reject: 'Rejected', cancel: 'Voided' }[decision.action]
          : stage?.number === step.number
            ? 'Pending'
            : stage && stage.number < step.number ? 'Not started' : 'Skipped';
        reviewers[role].push({
          name: person.name,
          status,
          requestedAt: approval.created_at,
          actionAt: decision?.at,
          reason: canReadReasons ? decision?.remark : undefined,
        });
      }
    }
    result.set(mission.id, reviewers);
  }
  return result;
}
