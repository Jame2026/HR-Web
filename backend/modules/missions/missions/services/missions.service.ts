import { assertMissionManager, canIncludeMissionMember, canManageMission, missionReadScope } from '../policies/mission-access.js';
import { canFileForEmployee, type RequestAccess } from '../../../../services/request-access-policy.js';
import { randomUUID } from 'node:crypto';
import { canReadRequests, notifyRequestCc } from '../../../approval-flows/services/request-access.js';
import { notifyMissionAssignees, notifyMissionManagers, readMissionTeamNotice } from './mission-team-notices.js';
import { getMissionTypes, saveMissionTypes } from './mission-types.service.js';
import { getMission, getComments, addComment } from './mission-details.service.js';
import { Request } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { getRequestAccess, getModuleAccess, assertRecordAccess, employeeScopeWhere } from '../../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../../utils/http-error.js';
import { getApprovalDecisionRole, readApprovalState, recordApprovalDecision } from '../../../approval-flows/services/approval-flow.service.js';
import { loadApprovalListFields } from '../../../approval-flows/services/approval-list-fields.js';
import { loadMissionExportApprovals } from './mission-export-approvals.js';
import { applyApprovalDecisionToModule } from '../../../approval-flows/services/approval-module-actions.js';
import { createMissionGroupWithApproval, createMissionWithApproval, findMissionApproval, findMissionApprovalLeads, findMissionTeam } from './mission-global-approval.js';
import { validateMissionAttachments } from '../services/mission-attachment-access.js';
import { redactEmployeePay, redactOneEmployeePay } from '../policies/mission-pay.js';
import { filterActiveEmployees } from '../../../../services/employee-exit-status.js';

/** Refuses a mission for anyone who has left: exit status, or a staff exit that is not cancelled. */
async function assertEmployeesActive(db: Prisma.TransactionClient, employees: { id: string; status: string | null }[]) {
  const active = new Set((await filterActiveEmployees(db, employees)).map((employee) => employee.id));
  if (employees.some((employee) => !active.has(employee.id))) {
    throw new ConflictError('Exited staff cannot be added to a mission');
  }
}


import {
  EMPLOYEE_SELECT, serializeMission, loadMission, parseDate, uuidSchema,
  type ListMissionsQuery,
  type MissionCreateDTO, type MissionUpdateDTO,
} from '../../../../validators/missions.validator.js';
import { MissionStatus } from '../../constants/mission-status.enums.js';

async function resolveEmployeeId(value: string): Promise<string> {
  if (uuidSchema.safeParse(value).success) return value;
  const emp = await prisma.employees.findFirst({
    where: { employee_code: value, deleted_at: null },
    select: { id: true },
  });
  if (!emp) throw new NotFoundError(`Employee with code '${value}' not found`);
  return emp.id;
}


function resolveMissionDate(date: string | null | undefined, dueDate: string | null | undefined) {
  if (date) return parseDate(date);
  return dueDate ? parseDate(dueDate) : new Date();
}

export class MissionsService {
  private async validateTeamMembers(access: RequestAccess, lead: { id: string }, employeeIds: string[] | null | undefined) {
    const ids = [...new Set(employeeIds ?? [])].filter(id => id !== lead.id);
    if (!ids.length) return [];
    const employees = await prisma.employees.findMany({
      where: { id: { in: ids }, deleted_at: null },
      select: { id: true, branch_id: true, status: true },
    });
    if (employees.length !== ids.length) throw new NotFoundError('One or more mission team members were not found');
    await assertEmployeesActive(prisma, employees);
    for (const employee of employees) {
      if (!canIncludeMissionMember(access, lead, employee)) throw new ForbiddenError('You cannot add this employee to the mission');
    }
    return employees;
  }

  async getCreationEmployees(req: Request, outsideWork: boolean, branchId?: string) {
    const access = await getRequestAccess(req, outsideWork ? 'attendance' : 'missions');
    if (!access.global && !access.hasModule && !access.employeeId) throw new ForbiddenError('Mission employee access required');
    const selfServiceMission = !outsideWork && !access.hasModule;
    if (branchId && !selfServiceMission) assertRecordAccess(access, { branchId }, { allowOwn: false });
    const where = {
      deleted_at: null,
      ...employeeScopeWhere(access),
      ...(branchId && !selfServiceMission ? { branch_id: branchId } : {}),
    };
    const [rows, payrollAccess] = await Promise.all([
      prisma.employees.findMany({
        where,
        select: {
          id: true, first_name: true, last_name: true, display_name: true, full_name: true,
          employee_code: true, biometric_user_id: true, role: true, position: true, division: true,
          bu_full_name: true, code_bu: true, department: true, avatar_url: true, join_date: true,
          start_date: true, reports_to: true, line_manager: true, head_of_department: true,
          head_of_department_id: true, branch_id: true, status: true, basic_salary: true,
          contract_rate: true, contract_rate_currency: true, contract_rate_frequency: true,
          tax_method: true, contract_type: true, employment_type: true, site: true,
          branches: { select: { name: true, location: true } },
          work_locations: { select: { name: true } },
        },
        orderBy: { first_name: 'asc' },
      }),
      getModuleAccess(req, 'payroll'),
    ]);
    const activeRows = await filterActiveEmployees(prisma, rows);
    const visibleEmployees = activeRows.map((employee) => {
      const canReadPay = canAccessRecord(payrollAccess, { employeeId: employee.id, branchId: employee.branch_id });
      return {
        ...employee,
        join_date: employee.join_date?.toISOString().slice(0, 10) ?? null,
        start_date: employee.start_date?.toISOString().slice(0, 10) ?? null,
        basic_salary: canReadPay && employee.basic_salary != null ? Number(employee.basic_salary) : null,
        contract_rate: canReadPay && employee.contract_rate != null ? Number(employee.contract_rate) : null,
        ...(canReadPay ? {} : { tax_method: null }),
      };
    });
    // Keep the full profile for the requester and expose only picker fields for peers.
    const own = selfServiceMission && activeRows.find(employee => employee.id === access.employeeId);
    if (!own) return visibleEmployees;
    const teammates = await prisma.employees.findMany({
      where: { branch_id: branchId ?? { not: null }, deleted_at: null, id: { not: own.id } },
      select: {
        id: true, first_name: true, last_name: true, display_name: true, full_name: true,
        employee_code: true, department: true, position: true, avatar_url: true, branch_id: true,
        bu_full_name: true, status: true, branches: { select: { name: true } },
      },
      orderBy: { first_name: 'asc' },
    });
    return [...visibleEmployees, ...await filterActiveEmployees(prisma, teammates)];
  }

  async submitScheduledTask(access: RequestAccess, input: { employeeIds: string[]; assignedBy: string | null; branchId: string | null; title: string; description: string; outsideWork: boolean; missionType: string; missionFor: string; fromDate: string; toDate: string; fromTime: string | null; toTime: string | null; totalDays: number; remark: string | null; attachmentUrl: string | null; attachmentName: string | null; address?: string | null; latitude?: number | null; longitude?: number | null; accuracyM?: number | null; autoApprove?: boolean }, creator: string | null, actor: { name: string; role: string } = { name: 'Administrator', role: 'Super Admin' }) {
    return prisma.$transaction(async (tx) => {
      const employeeIds = [...new Set(input.employeeIds)];
      const employees = await tx.employees.findMany({
        where: { id: { in: employeeIds }, deleted_at: null },
        select: { id: true, branch_id: true, status: true, reports_to: true, head_of_department_id: true },
      });
      if (employees.length !== employeeIds.length) throw new NotFoundError('One or more scheduled employees were not found');
      await assertEmployeesActive(tx, employees);
      const lead = employees.find(employee => employee.id === employeeIds[0]);
      if (!input.outsideWork && (!lead || !canFileForEmployee(access, lead))) {
        throw new ForbiddenError('You cannot file a mission for this employee');
      }
      for (const employee of employees) {
        if (input.outsideWork) {
          assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: false });
        } else if (lead && !canIncludeMissionMember(access, lead, employee)) {
          throw new ForbiddenError('You cannot add this employee to the mission');
        }
      }
      // Employees may come from several branches or BUs: each record is filed under its employee's own branch.
      const branchOf = new Map(employees.map((employee) => [employee.id, employee.branch_id]));
      if (input.outsideWork) {
        return Promise.all(employeeIds.map((employeeId) => tx.working_outside.create({ data: {
          title: input.title, description: input.description, employee_id: employeeId, assigned_by: input.assignedBy, branch_id: branchOf.get(employeeId) ?? null,
          work_type: 'Outside Work', work_date: new Date(`${input.fromDate}T00:00:00.000Z`), status: 'in_progress', work_status: null,
          work_address: input.address ?? null, work_lat: input.latitude ?? null, work_lng: input.longitude ?? null, work_accuracy_m: input.accuracyM ?? null,
        } })));
      }
      const missionData = (employeeId: string) => ({
        employee_id: employeeId, assigned_by: input.assignedBy, branch_id: branchOf.get(employeeId) ?? null, mission_type: input.missionType || 'Official Mission',
        mission_for: input.missionFor, title: input.title, description: input.description, remark: input.remark,
        from_date: new Date(`${input.fromDate}T00:00:00.000Z`), to_date: new Date(`${input.toDate}T00:00:00.000Z`),
        from_time: input.fromTime, to_time: input.toTime, total_days: input.totalDays, attachment_url: input.attachmentUrl,
        attachment_name: input.attachmentName, team_employee_ids: input.employeeIds, status: MissionStatus.Todo, priority: 'high',
        created_by: creator,
      });
      if (input.autoApprove) {
        // Super admin "Create New Mission": saved as Record with no approval flow (like Time Request); the audit log records who did it.
        if (!access.isSuperAdmin) throw new ForbiddenError('Only super administrators can automatically approve missions');
        const created_at = new Date();
        const mission_group_id = randomUUID();
        const records = await Promise.all(employeeIds.map(async (employeeId) => {
          const mission = await tx.missions.create({ data: { ...missionData(employeeId), created_at, mission_group_id, status: MissionStatus.Record } });
          await tx.audit_logs.create({ data: {
            // audit_logs only accepts set module names and actions; missions are logged under 'tasks'.
            module: 'tasks', action: 'approved', entity_type: 'mission', entity_id: mission.id,
            actor_name: actor.name, actor_role: actor.role, branch_id: mission.branch_id,
            description: `Created mission "${mission.title}" as Record (no approval needed)`,
            metadata: { auto_approved: true, created_by: creator },
          } });
          return { ...mission, approval_instance_id: null };
        }));
        await notifyRequestCc(tx, 'mission', records[0].id, input.branchId, 'Recorded', creator ? [creator] : []);
        await notifyMissionAssignees(tx, records[0], employeeIds);
        await notifyMissionManagers(tx, records[0], records.slice(1), MissionStatus.Record);
        return records;
      }
      // One approval for the whole mission, from the main employee's flow (sent first); the team follows it.
      return createMissionGroupWithApproval(tx, employeeIds.map(missionData), creator);
    }, { timeout: 30000 });
  }
  getMissionTypes = getMissionTypes;
  saveMissionTypes = saveMissionTypes;

  async listMissions(req: Request, query: ListMissionsQuery) {
    const access = await getRequestAccess(req, 'missions');
    const extended = await canReadRequests(prisma, 'mission', access.employeeId);
    const resolvedId = query.employeeId ? await resolveEmployeeId(query.employeeId) : undefined;
    const include = {
      employees_missions_employee_idToemployees: { select: EMPLOYEE_SELECT },
      employees_missions_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true, avatar_url: true } },
    } as const;
    const rows = await prisma.missions.findMany({
      where: {
        deleted_at: null,
        ...(resolvedId ? { employee_id: resolvedId } : {}),
        ...(query.status ? { status: query.status } : {}),
        AND: await missionReadScope(prisma, access, req.user!.id, 'read', extended),
      },
      orderBy: { created_at: 'desc' }, take: 500, include,
    });
    const groupIds = [...new Set(rows.flatMap(row => row.mission_group_id ? [row.mission_group_id] : []))];
    const teamCounts = groupIds.length ? await prisma.missions.groupBy({
      by: ['mission_group_id'],
      where: { mission_group_id: { in: groupIds }, deleted_at: null },
      _count: { _all: true },
    }) : [];
    const countByGroup = new Map(teamCounts.map(team => [team.mission_group_id, team._count._all]));
    // Same approval fields as the Time Request list: review link, approver names, and a decision version for those who can act.
    const user = { canReadRequests: extended, userId: req.user!.id, employeeId: req.user!.employeeId ?? null, isSuperAdmin: Boolean(access.isSuperAdmin) };
    const approvals = await loadApprovalListFields(prisma, 'mission', rows.map(row => row.id), user);
    // One approval per mission: the other employees' records show the first employee's approval.
    const leads = await findMissionApprovalLeads(prisma, rows.filter(row => !approvals.get(row.id)?.managed_by_global_approval));
    const leadApprovals = await loadApprovalListFields(prisma, 'mission', [...new Set(leads.values())], user);
    const exportApprovals = query.include_export_approvals ? await loadMissionExportApprovals(prisma, rows, leads, user) : undefined;
    const none = { approval_instance_id: null, managed_by_global_approval: false, approval_approver_names: [] };
    return redactEmployeePay(req, rows.map(row => {
      const own = approvals.get(row.id);
      const lead = leads.get(row.id);
      return {
        ...serializeMission(row),
        ...(exportApprovals && { export_approvals: exportApprovals.get(row.id) }),
        mission_employee_count: row.mission_group_id ? countByGroup.get(row.mission_group_id) : undefined,
        can_manage_mission: canManageMission(access, row.employees_missions_employee_idToemployees.branch_id),
        ...(own?.managed_by_global_approval ? own : (lead && leadApprovals.get(lead)) || own || none),
      };
    }));
  }

  getMission = getMission;
  getTeamNotice = (id: string, userId: string) => readMissionTeamNotice(prisma, id, userId);
  getComments = getComments;
  addComment = addComment;

  async createMission(req: Request, dto: MissionCreateDTO) {
    const assignedTo = await resolveEmployeeId(dto.assigned_to);
    const access = await getRequestAccess(req, 'missions');
    const targetOwner = await prisma.employees.findFirst({
      where: { id: assignedTo, deleted_at: null },
      select: { branch_id: true, id: true, status: true, reports_to: true, head_of_department_id: true },
    });
    if (!targetOwner) throw new NotFoundError('Mission assignee not found');
    await assertEmployeesActive(prisma, [targetOwner]);
    if (!canFileForEmployee(access, targetOwner)) throw new ForbiddenError('You cannot file a mission for this employee');
    const team = await this.validateTeamMembers(access, targetOwner, dto.team_employee_ids);
    await validateMissionAttachments(req, assignedTo, dto.attachment_url);
    // Actor identity comes from the authenticated session; never trust a caller-supplied assigned_by value.
    const assignedBy = access.employeeId ?? assignedTo;

    const creator = req.user?.id ?? null;
    const data: Prisma.missionsUncheckedCreateInput = {
      title: dto.title,
      description: dto.description ?? null,
      employee_id: assignedTo,
      assigned_by: assignedBy,
      branch_id: targetOwner.branch_id,
      mission_type: dto.mission_type ?? 'Official Mission',
      mission_for: dto.mission_for ?? 'daily',
      from_date: resolveMissionDate(dto.from_date, dto.due_date),
      to_date: resolveMissionDate(dto.to_date, dto.due_date),
      from_time: dto.from_time ?? null,
      to_time: dto.to_time ?? null,
      total_days: dto.total_days ?? 1,
      remark: dto.remark ?? null,
      attachment_url: dto.attachment_url ?? null,
      attachment_name: dto.attachment_name ?? null,
      team_employee_ids: dto.team_employee_ids ?? [],
      status: dto.status ?? MissionStatus.Todo,
      priority: dto.priority ?? 'medium',
      created_by: creator,
    };
    const include = {
      employees_missions_employee_idToemployees: { select: EMPLOYEE_SELECT },
      employees_missions_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true, avatar_url: true } },
    } as const;
    const created = await prisma.$transaction(async tx => {
      if (!access.hasModule && team.length) {
        if (team.length >= 100) throw new ConflictError('A mission can include at most 100 employees');
        const records = [targetOwner, ...team].map(employee => ({ ...data, employee_id: employee.id, branch_id: employee.branch_id }));
        const [lead] = await createMissionGroupWithApproval(tx, records, creator, include);
        return lead;
      }
      return createMissionWithApproval(tx, data, creator, include);
    }, { timeout: 30000 });
    return redactOneEmployeePay(req, serializeMission(created));
  }

  async updateMission(req: Request, id: string, dto: MissionUpdateDTO) {
    const { mission, owner } = await loadMission(id);
    const access = await getRequestAccess(req, 'missions');
    assertMissionManager(access, owner.branchId);
    await validateMissionAttachments(req, mission.employee_id, dto.attachment_url, mission.attachment_url);
    const approval = await findMissionApproval(prisma, mission);
    if ((mission.status !== MissionStatus.Approved && mission.status !== MissionStatus.Record) || (approval && approval.status !== 'approved')) {
      throw new ConflictError('This mission can only be updated after approval');
    }
    const updated = await prisma.missions.update({
      where: { id: mission.id, deleted_at: null, status: mission.status },
      data: { attachment_url: dto.attachment_url, attachment_name: dto.attachment_name ?? null, updated_at: new Date() },
      include: {
        employees_missions_employee_idToemployees: { select: EMPLOYEE_SELECT },
        employees_missions_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true, avatar_url: true } },
      },
    });
    return redactOneEmployeePay(req, serializeMission(updated));
  }

  /**
   * Voids a mission. Missions have no Cancelled status, so a void is recorded as a rejection with its reason.
   * - Waiting for approval: only an approver of the waiting step (or a CC) may void it, as on Time Request;
   *   the approval is closed as rejected and the requester is told.
   * - Approved, or an older mission without approval: anyone who may edit the mission may void it; the status
   *   becomes Rejected and the reason goes to the audit log.
   */
  async voidMission(req: Request, id: string, remark: string) {
    const { mission, owner } = await loadMission(id);
    const access = await getRequestAccess(req, 'missions');
    if (mission.status !== MissionStatus.PendingApproval) assertMissionManager(access, owner.branchId);
    if (mission.status === MissionStatus.Cancelled) throw new ConflictError('This mission is already cancelled');
    if (mission.status === MissionStatus.Rejected) throw new ConflictError('This mission is already rejected');
    const actor = { userId: req.user!.id, employeeId: req.user!.employeeId ?? null };
    const actorName = req.user?.email || 'Employee';
    await prisma.$transaction(async (tx) => {
      const flow = await findMissionApproval(tx, mission);
      if (mission.status === MissionStatus.PendingApproval) {
        if (!flow || flow.status !== 'pending') throw new ConflictError('The approval changed. Refresh and try again.');
        const state = readApprovalState(flow);
        if (!getApprovalDecisionRole(flow, state.snapshot, state.stage, actor)) {
          throw new ForbiddenError('Only an approver of this mission can void it');
        }
        // Voiding the main employee (whose approval the team follows) rejects the whole mission. Voiding a team
        // member, or one employee of an older mission while others still wait, rejects only that record.
        const team = await findMissionTeam(tx, mission.id);
        const othersWaiting = team.filter(row => row.id !== mission.id && !row.deleted_at && row.status === MissionStatus.PendingApproval);
        const withOwnApproval = new Set((await tx.approval_instances.findMany({
          where: { module: 'mission', request_id: { in: othersWaiting.map(row => row.id) } }, select: { request_id: true },
        })).map(row => row.request_id));
        const followers = othersWaiting.filter(row => !withOwnApproval.has(row.id));
        if (!othersWaiting.length || (flow.request_id === mission.id && followers.length > 0)) {
          await applyApprovalDecisionToModule(tx, flow, actor, 'reject', `Voided: ${remark}`, actorName);
          return;
        }
        if (flow.request_id === mission.id) await recordApprovalDecision(tx, flow, actor, 'reject', `Voided: ${remark}`);

      }
      const saved = await tx.missions.updateMany({
        where: { id: mission.id, status: mission.status, deleted_at: null },
        data: { status: MissionStatus.Rejected, updated_at: new Date() },
      });
      if (!saved.count) throw new ConflictError('This mission changed. Refresh and try again.');
      await tx.audit_logs.create({ data: {
        // audit_logs only accepts set module names and actions; missions are logged under 'tasks'.
        module: 'tasks', action: 'rejected', entity_type: 'mission', entity_id: mission.id,
        actor_name: actorName, actor_role: req.user?.role || 'Staff', branch_id: mission.branch_id,
        description: `Voided mission "${mission.title}": ${remark}`,
        metadata: { reason: remark, previous_status: mission.status },
      } });
    });
    return { id: mission.id, status: MissionStatus.Rejected };
  }

  /**
   * Soft-deletes a mission of any status and records who deleted it and why in the audit log.
   * The status and any approval are left as they are, so a restore from the Recycle Bin brings the
   * mission back exactly as it was (a waiting mission is still waiting). While deleted, approval
   * decisions on it are refused.
   */
  async deleteMission(req: Request, id: string, reason: string) {
    const { mission, owner } = await loadMission(id);
    const access = await getRequestAccess(req, 'missions');
    assertMissionManager(access, owner.branchId);
    const actor = req.user?.email ?? req.user?.id ?? null;
    await prisma.$transaction(async (tx) => {
      const deleted = await tx.missions.updateMany({
        where: { id: mission.id, deleted_at: null },
        data: { deleted_at: new Date(), deleted_by: actor, updated_at: new Date() },
      });
      if (!deleted.count) throw new ConflictError('This mission was already deleted');
      await tx.audit_logs.create({ data: {
        // audit_logs only accepts set module names and actions; missions are logged under 'tasks'.
        module: 'tasks', action: 'deleted', entity_type: 'mission', entity_id: mission.id,
        actor_name: actor || 'Unknown', actor_role: req.user?.role || 'Staff', branch_id: mission.branch_id,
        description: `Deleted mission "${mission.title}": ${reason}`,
        metadata: { reason, title: mission.title, employee_id: mission.employee_id, status: mission.status },
      } });
    });
    return { id: mission.id };
  }
}

export const missionsService = new MissionsService();
