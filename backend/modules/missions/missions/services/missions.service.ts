import { getMissionTypes, saveMissionTypes } from './mission-types.service.js';
import { getMission, getComments, addComment } from './mission-details.service.js';
import { Request } from 'express';
import { prisma } from '../../../../config/database.js';
import { getModuleAccess, assertRecordAccess, employeeScopeWhere, type ModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ForbiddenError, NotFoundError } from '../../../../utils/http-error.js';
import { assertStorageUrl } from '../../../documents-storage/services/storage-url-policy.js';
import { redactEmployeePay, redactOneEmployeePay } from '../policies/mission-pay.js';

const ASSIGNEE_STATUSES = new Set(['in_progress', 'done']);

function assertAssigneeUpdate(dto: MissionUpdateDTO) {
  const changed = Object.entries(dto).filter(([, value]) => value !== undefined).map(([key]) => key);
  if (changed.some((key) => key !== 'status') || !dto.status || !ASSIGNEE_STATUSES.has(dto.status)) {
    throw new ForbiddenError('You can only mark your own mission as in progress or done');
  }
}
import {
  EMPLOYEE_SELECT, serializeMission, loadMission, parseDate, uuidSchema,
  type ListMissionsQuery,
  type MissionCreateDTO, type MissionUpdateDTO,
} from '../../../../validators/missions.validator.js';

async function resolveEmployeeId(value: string): Promise<string> {
  if (uuidSchema.safeParse(value).success) return value;
  const emp = await prisma.employees.findFirst({
    where: { employee_code: value, deleted_at: null },
    select: { id: true },
  });
  if (!emp) throw new NotFoundError(`Employee with code '${value}' not found`);
  return emp.id;
}

function buildMissionUpdate(dto: MissionUpdateDTO, mission: { from_date: Date; to_date: Date }) {
  const fields = [
    'title', 'description', 'mission_type', 'mission_for', 'from_time', 'to_time',
    'total_days', 'remark', 'attachment_url', 'attachment_name', 'status', 'priority',
  ] as const;
  const data: Record<string, unknown> = Object.fromEntries(fields.filter((field) => dto[field] !== undefined).map((field) => [field, dto[field]]));
  if (dto.from_date !== undefined) data.from_date = dto.from_date ? parseDate(dto.from_date) : mission.from_date;
  if (dto.to_date !== undefined) data.to_date = dto.to_date ? parseDate(dto.to_date) : mission.to_date;
  if (dto.team_employee_ids !== undefined) data.team_employee_ids = dto.team_employee_ids ?? [];
  return { ...data, updated_at: new Date() };
}

function resolveMissionDate(date: string | null | undefined, dueDate: string | null | undefined) {
  if (date) return parseDate(date);
  return dueDate ? parseDate(dueDate) : new Date();
}

export class MissionsService {
  private async validateTeamMembers(access: ModuleAccess, branchId: string | null, employeeIds: string[] | null | undefined) {
    const ids = [...new Set(employeeIds ?? [])];
    if (!ids.length) return;
    const employees = await prisma.employees.findMany({
      where: { id: { in: ids }, deleted_at: null },
      select: { id: true, branch_id: true },
    });
    if (employees.length !== ids.length) throw new NotFoundError('One or more mission team members were not found');
    for (const employee of employees) {
      if (employee.branch_id !== branchId) throw new ForbiddenError('Mission team members must belong to the mission branch');
      assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id });
    }
  }

  async getCreationEmployees(req: Request, outsideWork: boolean, branchId?: string) {
    const access = await getModuleAccess(req, outsideWork ? 'attendance' : 'missions');
    if (!access.global && !access.hasModule && !access.employeeId) throw new ForbiddenError('Mission employee access required');
    if (branchId) assertRecordAccess(access, { branchId }, { allowOwn: false });
    const where = {
      deleted_at: null,
      ...employeeScopeWhere(access),
      ...(branchId ? { branch_id: branchId } : {}),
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
    return rows.map((employee) => {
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
  }

  async submitScheduledTask(access: ModuleAccess, input: { employeeIds: string[]; assignedBy: string | null; branchId: string | null; title: string; description: string; outsideWork: boolean; missionType: string; missionFor: string; fromDate: string; toDate: string; fromTime: string | null; toTime: string | null; totalDays: number; remark: string | null; attachmentUrl: string | null; attachmentName: string | null; address?: string | null; latitude?: number | null; longitude?: number | null; accuracyM?: number | null }) {
    return prisma.$transaction(async (tx) => {
      const employeeIds = [...new Set(input.employeeIds)];
      const employees = await tx.employees.findMany({
        where: { id: { in: employeeIds }, deleted_at: null },
        select: { id: true, branch_id: true },
      });
      if (employees.length !== employeeIds.length) throw new NotFoundError('One or more scheduled employees were not found');
      for (const employee of employees) {
        if (employee.branch_id !== input.branchId) throw new ForbiddenError('Scheduled employees must belong to the selected branch');
        assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: false });
      }
      if (input.outsideWork) {
        return Promise.all(employeeIds.map((employeeId) => tx.working_outside.create({ data: {
          title: input.title, description: input.description, employee_id: employeeId, assigned_by: input.assignedBy, branch_id: input.branchId,
          work_type: 'Outside Work', work_date: new Date(`${input.fromDate}T00:00:00.000Z`), status: 'in_progress', work_status: null,
          work_address: input.address ?? null, work_lat: input.latitude ?? null, work_lng: input.longitude ?? null, work_accuracy_m: input.accuracyM ?? null,
        } })));
      }
      return Promise.all(employeeIds.map((employeeId) => tx.missions.create({ data: {
        employee_id: employeeId, assigned_by: input.assignedBy, branch_id: input.branchId, mission_type: input.missionType || 'Official Mission',
        mission_for: input.missionFor, title: input.title, description: input.description, remark: input.remark,
        from_date: new Date(`${input.fromDate}T00:00:00.000Z`), to_date: new Date(`${input.toDate}T00:00:00.000Z`),
        from_time: input.fromTime, to_time: input.toTime, total_days: input.totalDays, attachment_url: input.attachmentUrl,
        attachment_name: input.attachmentName, team_employee_ids: input.employeeIds, status: 'todo', priority: 'high',
      } })));
    });
  }
  getMissionTypes = getMissionTypes;
  saveMissionTypes = saveMissionTypes;

  async listMissions(req: Request, query: ListMissionsQuery) {
    const access = await getModuleAccess(req, 'missions');
    const resolvedId = query.employeeId ? await resolveEmployeeId(query.employeeId) : undefined;
    const rows = await prisma.missions.findMany({
      where: {
        deleted_at: null,
        ...(resolvedId ? { employee_id: resolvedId } : {}),
        ...(query.status ? { status: query.status } : {}),
        employees_missions_employee_idToemployees: employeeScopeWhere(access),
      },
      orderBy: { created_at: 'desc' }, take: 500,
      include: {
        employees_missions_employee_idToemployees: { select: EMPLOYEE_SELECT },
        employees_missions_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true } },
      },
    });
    return redactEmployeePay(req, rows.map(serializeMission));
  }

  getMission = getMission;
  getComments = getComments;
  addComment = addComment;

  async createMission(req: Request, dto: MissionCreateDTO) {
    const assignedTo = await resolveEmployeeId(dto.assigned_to);
    const access = await getModuleAccess(req, 'missions');
    const targetOwner = await prisma.employees.findFirst({
      where: { id: assignedTo, deleted_at: null },
      select: { branch_id: true, id: true },
    });
    if (!targetOwner) throw new NotFoundError('Mission assignee not found');
    assertRecordAccess(access, { employeeId: targetOwner.id, branchId: targetOwner.branch_id }, { allowOwn: false });
    await this.validateTeamMembers(access, targetOwner.branch_id, dto.team_employee_ids);
    assertStorageUrl(req, 'attachment_url', dto.attachment_url);
    // Actor identity comes from the authenticated session; never trust a caller-supplied assigned_by value.
    const assignedBy = access.employeeId ?? assignedTo;

    const created = await prisma.missions.create({
      data: {
        title: dto.title,
        description: dto.description ?? null,
        employee_id: assignedTo,
        assigned_by: assignedBy,
        branch_id: targetOwner?.branch_id ?? null,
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
        status: dto.status ?? 'todo',
        priority: dto.priority ?? 'medium',
        created_by: req.user?.id ?? null,
      },
      include: {
        employees_missions_employee_idToemployees: { select: EMPLOYEE_SELECT },
        employees_missions_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true } },
      },
    });
    return redactOneEmployeePay(req, serializeMission(created));
  }

  async updateMission(req: Request, id: string, dto: MissionUpdateDTO) {
    const { mission, owner } = await loadMission(id);
    const access = await getModuleAccess(req, 'missions');
    if (!canAccessRecord(access, owner, { allowOwn: false })) {
      assertRecordAccess(access, owner);
      assertAssigneeUpdate(dto);
    }
    assertStorageUrl(req, 'attachment_url', dto.attachment_url, mission.attachment_url);
    if (dto.team_employee_ids !== undefined) await this.validateTeamMembers(access, owner.branchId, dto.team_employee_ids);
    const updated = await prisma.missions.update({
      where: { id: mission.id },
      data: buildMissionUpdate(dto, mission),
      include: {
        employees_missions_employee_idToemployees: { select: EMPLOYEE_SELECT },
        employees_missions_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true } },
      },
    });
    return redactOneEmployeePay(req, serializeMission(updated));
  }

  async deleteMission(req: Request, id: string) {
    const { mission, owner } = await loadMission(id);
    const access = await getModuleAccess(req, 'missions');
    assertRecordAccess(access, owner, { allowOwn: false });
    await prisma.$transaction([
      prisma.missions.update({
        where: { id: mission.id },
        data: { deleted_at: new Date(), deleted_by: req.user?.email ?? req.user?.id ?? null, updated_at: new Date() },
      }),
      prisma.system_settings.deleteMany({ where: { key: `mission_comments:${mission.id}` } }),
    ]);
    return { id: mission.id };
  }
}

export const missionsService = new MissionsService();
