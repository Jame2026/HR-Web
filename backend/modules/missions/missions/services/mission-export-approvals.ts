import type { Tx } from '../../../approval-flows/types/approval-flow.types.js';
import { exportApprovalReviewers } from '../../../approval-flows/services/approval-export-reviewers.js';
import { canUserViewApproval } from '../../../approval-flows/services/approval-review.service.js';

type ExportMission = { id: string; employee_id: string };

export async function loadMissionExportApprovals(
  db: Tx,
  missions: ExportMission[],
  leads: Map<string, string>,
  user: { userId: string; employeeId: string | null; isSuperAdmin: boolean },
) {
  const result = new Map<string, ReturnType<typeof exportApprovalReviewers>>();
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
    result.set(mission.id, exportApprovalReviewers(approval, subject, canReadReasons));
  }
  return result;
}
