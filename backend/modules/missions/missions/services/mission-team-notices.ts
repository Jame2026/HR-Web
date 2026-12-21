import type { Prisma, missions } from '@prisma/client';
import { NotFoundError } from '../../../../utils/http-error.js';
import { employeeDisplayName, resolveReviewerAccounts, reviewerSubjectSelect } from '../../../approval-flows/repositories/approval-account-lookup.js';
import { loadActiveAssignments, selectApprovalAssignment } from '../../../approval-flows/services/approval-assignment-matching.js';
import { flowSchema } from '../../../approval-flows/policies/approval-policy.js';
import { resolveReviewerRuleEmployeeId } from '../../../approval-flows/services/approval-reviewer-resolution.js';
import { MissionStatus } from '../../constants/mission-status.enums.js';

type Tx = Prisma.TransactionClient;
type Assignment = Pick<missions, 'employee_id' | 'status'>;
const title = 'Mission team update';
const day = (date: Date) => date.toISOString().slice(0, 10);

/** Save assignment notices independently of the filing user's recruitment and notification permissions. */
export async function notifyMissionAssignees(tx: Tx, mission: missions, employeeIds: string[]) {
  const employees = await tx.employees.findMany({
    where: { id: { in: employeeIds }, deleted_at: null }, select: reviewerSubjectSelect,
  });
  const accounts = await resolveReviewerAccounts(tx, employees);
  const recipients = new Set(accounts.flatMap(account => account.userIds));
  if (!recipients.size) return;
  await tx.notifications.createMany({ data: [...recipients].map(recipient_user_id => ({
    source: 'system', type: 'info', title: 'Mission / Outside Work Assignment',
    message: `You have been assigned to "${mission.title}" (${mission.mission_type}). Schedule: ${day(mission.from_date)} – ${day(mission.to_date)}.`,
    entity_id: mission.id, recipient_user_id, branch_id: mission.branch_id,
  })) });
}

/** Resolve reporting lines independently of the approval snapshot. One entry per account, even across departments. */
async function managerReports(tx: Tx, members: Assignment[]) {
  const reports = new Map<string, { name: string; status: string }[]>();
  if (!members.length) return reports;
  const assignments = await loadActiveAssignments(tx, 'mission');
  if (!assignments.length) return reports;
  const subjects = await tx.employees.findMany({
    where: { id: { in: members.map(row => row.employee_id) }, deleted_at: null }, select: reviewerSubjectSelect,
  });
  const byManager = new Map<string, Set<string>>();
  for (const subject of subjects) {
    const assignment = selectApprovalAssignment(assignments, subject);
    if (!assignment) continue;
    const steps = flowSchema.shape.steps.safeParse(assignment.flow.steps);
    if (!steps.success) continue;
    // CC and other reviewer rules belong to the approval process, never to the manager FYI list.
    const types = new Set(steps.data.flatMap(step => step.mode === 'CC' ? [] : step.reviewers.map(rule => rule.type)));
    for (const type of ['supervisor', 'department_head'] as const) {
      if (!types.has(type)) continue;
      const id = await resolveReviewerRuleEmployeeId(tx, { type }, subject);
      if (!id || id === subject.id) continue;
      const ids = byManager.get(id) ?? new Set<string>();
      ids.add(subject.id);
      byManager.set(id, ids);
    }
  }
  if (!byManager.size) return reports;
  const managers = await tx.employees.findMany({
    where: { id: { in: [...byManager.keys()] }, deleted_at: null, status: 'active' }, select: reviewerSubjectSelect,
  });
  const accounts = await resolveReviewerAccounts(tx, managers);
  const byUser = new Map<string, Set<string>>();
  for (const manager of accounts) {
    for (const userId of manager.userIds) {
      const ids = byUser.get(userId) ?? new Set<string>();
      byManager.get(manager.employeeId)?.forEach(id => ids.add(id));
      byUser.set(userId, ids);
    }
  }
  const statuses = new Map(members.map(row => [row.employee_id, row.status]));
  for (const [userId, ids] of byUser) {
    reports.set(userId, subjects.filter(subject => ids.has(subject.id)).map(subject => ({
      name: employeeDisplayName(subject), status: statuses.get(subject.id)!,
    })));
  }
  return reports;
}

/** Direct records have no approval to notify the lead's managers. Include them in the same FYI batch. */
function noticeSubjects(lead: Assignment, teammates: Assignment[]) {
  return lead.status === MissionStatus.Record ? [lead, ...teammates] : teammates;
}

export async function notifyMissionManagers(tx: Tx, lead: missions, members: missions[], status: string) {
  const teammates = members.filter(row => !row.deleted_at && row.id !== lead.id);
  const reports = await managerReports(tx, noticeSubjects(lead, teammates));
  if (!reports.size) return;
  const label = status === MissionStatus.PendingApproval ? 'pending approval' : status === MissionStatus.Record ? 'recorded' : status;
  await tx.notifications.createMany({ data: [...reports].map(([recipient_user_id, team]) => ({
    title, source: 'system', type: 'info', recipient_user_id, entity_id: lead.id, branch_id: lead.branch_id,
    message: `${lead.title} · ${label} · ${day(lead.from_date)} – ${day(lead.to_date)}. Team members: ${team.map(row => row.name).join(', ')}. For information only.`,
  })) });
}

/** A notification alone cannot grant access. Recheck current reporting lines and return only the recipient's reports. */
export async function readMissionTeamNotice(tx: Tx, id: string, userId: string) {
  const missing = new NotFoundError('Mission notice not found');
  const notice = await tx.notifications.findFirst({
    where: { source: 'system', title, recipient_user_id: userId, entity_id: id }, select: { id: true },
  });
  if (!notice) throw missing;
  const lead = await tx.missions.findFirst({
    where: { id, deleted_at: null },
    include: { employees_missions_employee_idToemployees: { select: { display_name: true, first_name: true, last_name: true } } },
  });
  if (!lead) throw missing;
  const legacyTeam = Array.isArray(lead.team_employee_ids) ? lead.team_employee_ids : [];
  if (!lead.mission_group_id && legacyTeam[0] !== lead.employee_id) throw missing;
  const members = await tx.missions.findMany({
    where: {
      id: { not: id }, deleted_at: null, mission_group_id: lead.mission_group_id,
      ...(!lead.mission_group_id && {
        created_at: lead.created_at, assigned_by: lead.assigned_by, team_employee_ids: { equals: legacyTeam },
      }),
    },
    select: { employee_id: true, status: true },
  });
  const team = (await managerReports(tx, noticeSubjects(lead, members))).get(userId);
  if (!team?.length) throw missing;
  return {
    title: lead.title, missionType: lead.mission_type, leader: employeeDisplayName(lead.employees_missions_employee_idToemployees),
    fromDate: day(lead.from_date), toDate: day(lead.to_date), fromTime: lead.from_time, toTime: lead.to_time, team,
  };
}
