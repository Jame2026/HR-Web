import type { Prisma } from '@prisma/client';
import type { RequestAccess } from '../../../../services/request-access-policy.js';
import { ForbiddenError } from '../../../../utils/http-error.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';

/** A self-service requester can include coworkers from any business unit on a mission they lead. */
export function canIncludeMissionMember(
  access: RequestAccess,
  lead: { id: string },
  member: { id: string; branch_id: string | null },
) {
  return canAccessRecord(access, { employeeId: member.id, branchId: member.branch_id }) ||
    (!access.hasModule && lead.id === access.employeeId && member.branch_id !== null);
}

export function canManageMission(access: RequestAccess, branchId: string | null) {
  return access.isSuperAdmin || Boolean(access.hasModule && access.branchAdmin && branchId && access.branchId === branchId);
}

export function assertMissionManager(access: RequestAccess, branchId: string | null) {
  if (!canManageMission(access, branchId)) throw new ForbiddenError('Mission administrator access required');
}

// Only explicit approval membership extends visibility to a whole group. A reporting
// relationship with one member never grants access to the other employee records.
export async function missionReadScope(db: Prisma.TransactionClient, access: RequestAccess, userId: string, mode: 'read' | 'comment' = 'read', extended = false): Promise<Prisma.missionsWhereInput> {
  if (access.isSuperAdmin) return {};
  const OR: Prisma.missionsWhereInput[] = [];
  if (mode === 'read' && extended) {
    OR.push({ mission_type: { notIn: ['outside work', 'outside work / mission', 'working outside'], mode: 'insensitive' } });
  }
  if (access.employeeId) OR.push({ employee_id: access.employeeId });
  if (access.hasModule && access.branchId && (access.branchAdmin || (mode === 'read' && access.employeeId))) {
    OR.push({ employees_missions_employee_idToemployees: {
      branch_id: access.branchId,
      ...(access.branchAdmin ? {} : { OR: [
        { reports_to: access.employeeId! }, { head_of_department_id: access.employeeId! },
      ] }),
    } });
  }
  const approvals = await db.approval_instances.findMany({
    where: { module: 'mission', OR: [
      { participant_user_ids: { has: userId } }, { requester_user_ids: { has: userId } },
    ] },
    select: { request_id: true },
  });
  if (approvals.length) {
    const ids = approvals.map(row => row.request_id);
    OR.push({ id: { in: ids } });
    const leads = await db.missions.findMany({
      where: { id: { in: ids }, deleted_at: null, mission_group_id: { not: null } },
      select: { mission_group_id: true },
    });
    const groups = leads.flatMap(row => row.mission_group_id ? [row.mission_group_id] : []);
    if (groups.length) OR.push({ mission_group_id: { in: groups } });
  }
  return { OR };
}
