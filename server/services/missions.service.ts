import { Request } from 'express';
import { prisma } from '../config/database.js';
import { getModuleAccess, assertRecordAccess, employeeScopeWhere, type ModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from './module-access-policy.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import {
  EMPLOYEE_SELECT, serializeMission, loadMission, parseDate, uuidSchema,
  type ListMissionsQuery,
  type MissionCreateDTO, type MissionUpdateDTO,
} from '../validators/missions.validator.js';

const DEFAULT_MISSION_TYPES = [
  { id: "1", code: "PRO", name: "Mission in Province", remark: "The employee is on duty in other provinces.", status: "Disabled" },
  { id: "2", code: "CLO", name: "បិទហាង/Closing Store", remark: "When the finger scan machine is removed or electric cut off during closing store.", status: "Active" },
  { id: "3", code: "RDO", name: "Replace Day Off", remark: "", status: "Disabled" },
  { id: "4", code: "SP", name: "Suspension", remark: "", status: "Disabled" },
  { id: "5", code: "OBT", name: "ចុះបេសកកម្ម/Official Business Trip", remark: "", status: "Active" },
  { id: "6", code: "TRN", name: "ចូលរួមវគ្គបណ្តុះបណ្តាល/Training", remark: "The employee is attending training where there is no finger scan.", status: "Active" },
  { id: "7", code: "MTG", name: "ចូលរួមកិច្ចប្រជុំ/Meeting", remark: "The employee is attending a meeting where there is no finger scan.", status: "Active" },
  { id: "8", code: "SVY", name: "ចុះប្រមូលទិន្នន័យ/Survey", remark: "The employee is on a mission to conduct a survey.", status: "Active" },
  { id: "9", code: "ENT", name: "ចូលរួមព្រឹត្តិការណ៍របស់ក្រុមហ៊ុន/Company Event", remark: "The employee is attending a company event where there is no finger scan.", status: "Active" },
  { id: "10", code: "NSO", name: "ហាងទើបបើកថ្មី/New Store Opening", remark: "", status: "Active" },
];

async function resolveEmployeeId(value: string): Promise<string> {
  if (uuidSchema.safeParse(value).success) return value;
  const emp = await prisma.employees.findFirst({
    where: { employee_code: value, deleted_at: null },
    select: { id: true },
  });
  if (!emp) throw new NotFoundError(`Employee with code '${value}' not found`);
  return emp.id;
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

  async submitScheduledTask(access: ModuleAccess, input: { employeeIds: string[]; assignedBy: string | null; branchId: string | null; title: string; description: string; outsideWork: boolean; missionType: string; missionFor: string; fromDate: string; toDate: string; fromTime: string | null; toTime: string | null; totalDays: number; remark: string | null; attachmentUrl: string | null; attachmentName: string | null }) {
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
  async getMissionTypes() {
    const row = await prisma.system_settings.findUnique({
      where: { key: 'mission_types' },
      select: { value: true },
    });
    if (row?.value) {
      try {
        const parsed = JSON.parse(row.value);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        /* ignore */
      }
    }
    const defaultJson = JSON.stringify(DEFAULT_MISSION_TYPES);
    await prisma.system_settings.upsert({
      where: { key: 'mission_types' },
      create: { key: 'mission_types', value: defaultJson, type: 'json' },
      update: {},
    });
    return DEFAULT_MISSION_TYPES;
  }

  async saveMissionTypes(req: Request, types: unknown[]) {
    if (!req.user?.id) throw new ForbiddenError('Authentication required');
    const assignment = await prisma.user_role_assignments.findFirst({
      where: {
        deleted_at: null,
        OR: [
          { user_id: req.user.id },
          ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : []),
        ],
      },
      select: { app_roles: { select: { is_admin: true } } },
      orderBy: { updated_at: 'desc' },
    });
    if (!assignment?.app_roles?.is_admin) throw new ForbiddenError('Only administrators can change mission types');
    const val = JSON.stringify(types);
    await prisma.system_settings.upsert({
      where: { key: 'mission_types' },
      create: { key: 'mission_types', value: val, type: 'json' },
      update: { value: val, updated_at: new Date() },
    });
    return types;
  }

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
    return rows.map(serializeMission);
  }

  async getMission(req: Request, id: string) {
    const { mission, owner } = await loadMission(id);
    const access = await getModuleAccess(req, 'missions');
    if (!canAccessRecord(access, owner)) throw new ForbiddenError();
    const full = await prisma.missions.findFirst({
      where: { id: mission.id },
      include: {
        employees_missions_employee_idToemployees: { select: EMPLOYEE_SELECT },
        employees_missions_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true } },
      },
    });
    const serialized = serializeMission(full ?? mission);

    // Resolve team employees
    let teamEmployees: any[] = [];
    if (Array.isArray(serialized.team_employee_ids) && serialized.team_employee_ids.length > 0) {
      teamEmployees = await prisma.employees.findMany({
        where: { id: { in: serialized.team_employee_ids }, deleted_at: null },
        select: EMPLOYEE_SELECT,
      });
    }

    // Resolve comments
    let comments: any[] = [];
    const commentsRow = await prisma.system_settings.findUnique({
      where: { key: `mission_comments:${id}` },
      select: { value: true },
    });
    if (commentsRow?.value) {
      try {
        const parsed = JSON.parse(commentsRow.value);
        if (Array.isArray(parsed)) comments = parsed;
      } catch {
        // ignore
      }
    }

    // Resolve approvers
    const emp = (full ?? mission).employees_missions_employee_idToemployees as any;
    let supervisorName = emp?.line_manager || '';
    let supervisorAvatar = '';
    let supervisorPosition = '';

    if (emp?.employees) {
      const sup = emp.employees;
      supervisorName = sup.full_name || sup.display_name || `${sup.first_name} ${sup.last_name}`.trim();
      supervisorAvatar = sup.avatar_url || '';
      supervisorPosition = sup.position || '';
    } else if (emp?.reports_to) {
      const sup = await prisma.employees.findUnique({
        where: { id: emp.reports_to },
        select: { first_name: true, last_name: true, display_name: true, full_name: true, avatar_url: true, position: true },
      });
      if (sup) {
        supervisorName = sup.full_name || sup.display_name || `${sup.first_name} ${sup.last_name}`.trim();
        supervisorAvatar = sup.avatar_url || '';
        supervisorPosition = sup.position || '';
      }
    }

    let hodName = emp?.head_of_department || 'Head of Department / HR';
    let hodAvatar = '';
    let hodPosition = 'HR Admin';

    if (emp?.head_of_department_id) {
      const hod = await prisma.employees.findUnique({
        where: { id: emp.head_of_department_id },
        select: { first_name: true, last_name: true, display_name: true, full_name: true, avatar_url: true, position: true },
      });
      if (hod) {
        hodName = hod.full_name || hod.display_name || `${hod.first_name} ${hod.last_name}`.trim();
        hodAvatar = hod.avatar_url || '';
        hodPosition = hod.position || 'Head of Department';
      }
    }

    return {
      ...serialized,
      team_employees: teamEmployees,
      comments,
      approvers: {
        supervisor: {
          name: supervisorName,
          avatar_url: supervisorAvatar,
          position: supervisorPosition,
        },
        headOfDepartment: {
          name: hodName,
          avatar_url: hodAvatar,
          position: hodPosition,
        },
      },
    };
  }

  async getComments(req: Request, id: string) {
    const { owner } = await loadMission(id);
    const access = await getModuleAccess(req, 'missions');
    if (!canAccessRecord(access, owner)) throw new ForbiddenError();

    const row = await prisma.system_settings.findUnique({
      where: { key: `mission_comments:${id}` },
      select: { value: true },
    });
    if (row?.value) {
      try {
        const parsed = JSON.parse(row.value);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // ignore
      }
    }
    return [];
  }

  async addComment(req: Request, id: string, content: string) {
    const { owner } = await loadMission(id);
    const access = await getModuleAccess(req, 'missions');
    if (!canAccessRecord(access, owner)) throw new ForbiddenError();
    if (!content || !content.trim()) throw new ValidationError('Comment cannot be empty');

    const settingKey = `mission_comments:${id}`;
    return prisma.$transaction(async (tx) => {
      // Ensure a row exists, then serialize concurrent append operations on it.
      await tx.system_settings.upsert({
        where: { key: settingKey },
        create: { key: settingKey, value: '[]', type: 'json' },
        update: { updated_at: new Date() },
      });
      await tx.$queryRaw`SELECT key FROM public.system_settings WHERE key = ${settingKey} FOR UPDATE`;

      const row = await tx.system_settings.findUnique({ where: { key: settingKey }, select: { value: true } });
      let comments: any[] = [];
      if (row?.value) {
        try {
          const parsed = JSON.parse(row.value);
          if (Array.isArray(parsed)) comments = parsed;
        } catch {
          // Ignore invalid legacy values; the next write repairs them as an array.
        }
      }

      let authorName = req.user?.email || 'User';
      let authorAvatar = '';
      if (req.user?.id) {
        const userEmp = await tx.employees.findFirst({
          where: {
            OR: [
              { id: req.user.id },
              ...(req.user.email ? [{ email: req.user.email }] : []),
            ],
            deleted_at: null,
          },
          select: { first_name: true, last_name: true, display_name: true, full_name: true, avatar_url: true },
        });
        if (userEmp) {
          authorName = userEmp.full_name || userEmp.display_name || `${userEmp.first_name} ${userEmp.last_name}`.trim();
          authorAvatar = userEmp.avatar_url || '';
        }
      }

      comments.push({
        id: crypto.randomUUID(),
        mission_id: id,
        user_id: req.user?.id,
        user_name: authorName,
        user_avatar: authorAvatar,
        content: content.trim(),
        created_at: new Date().toISOString(),
      });
      await tx.system_settings.update({ where: { key: settingKey }, data: { value: JSON.stringify(comments), updated_at: new Date() } });
      return comments;
    });
  }

  async createMission(req: Request, dto: MissionCreateDTO) {
    const assignedTo = await resolveEmployeeId(dto.assigned_to);
    const access = await getModuleAccess(req, 'missions');
    const targetOwner = await prisma.employees.findFirst({
      where: { id: assignedTo, deleted_at: null },
      select: { branch_id: true, id: true },
    });
    if (!targetOwner) throw new NotFoundError('Mission assignee not found');
    assertRecordAccess(access, { employeeId: targetOwner.id, branchId: targetOwner.branch_id });
    await this.validateTeamMembers(access, targetOwner.branch_id, dto.team_employee_ids);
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
        from_date: dto.from_date ? parseDate(dto.from_date) : (dto.due_date ? parseDate(dto.due_date) : new Date()),
        to_date: dto.to_date ? parseDate(dto.to_date) : (dto.due_date ? parseDate(dto.due_date) : new Date()),
        from_time: dto.from_time ?? null,
        to_time: dto.to_time ?? null,
        total_days: dto.total_days != null ? dto.total_days : 1,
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
    return serializeMission(created);
  }

  async updateMission(req: Request, id: string, dto: MissionUpdateDTO) {
    const { mission, owner } = await loadMission(id);
    const access = await getModuleAccess(req, 'missions');
    assertRecordAccess(access, owner);
    if (dto.team_employee_ids !== undefined) await this.validateTeamMembers(access, owner.branchId, dto.team_employee_ids);
    const updated = await prisma.missions.update({
      where: { id: mission.id },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.mission_type !== undefined && { mission_type: dto.mission_type }),
        ...(dto.mission_for !== undefined && { mission_for: dto.mission_for }),
        ...(dto.from_date !== undefined && { from_date: dto.from_date ? parseDate(dto.from_date) : mission.from_date }),
        ...(dto.to_date !== undefined && { to_date: dto.to_date ? parseDate(dto.to_date) : mission.to_date }),
        ...(dto.from_time !== undefined && { from_time: dto.from_time }),
        ...(dto.to_time !== undefined && { to_time: dto.to_time }),
        ...(dto.total_days !== undefined && { total_days: dto.total_days }),
        ...(dto.remark !== undefined && { remark: dto.remark }),
        ...(dto.attachment_url !== undefined && { attachment_url: dto.attachment_url }),
        ...(dto.attachment_name !== undefined && { attachment_name: dto.attachment_name }),
        ...(dto.team_employee_ids !== undefined && { team_employee_ids: dto.team_employee_ids ?? [] }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.priority !== undefined && { priority: dto.priority }),
        updated_at: new Date(),
      },
      include: {
        employees_missions_employee_idToemployees: { select: EMPLOYEE_SELECT },
        employees_missions_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true } },
      },
    });
    return serializeMission(updated);
  }

  async deleteMission(req: Request, id: string) {
    const { mission, owner } = await loadMission(id);
    const access = await getModuleAccess(req, 'missions');
    assertRecordAccess(access, owner);
    await prisma.missions.update({
      where: { id: mission.id },
      data: { deleted_at: new Date(), deleted_by: req.user?.email ?? req.user?.id ?? null, updated_at: new Date() },
    });
    return { id: mission.id };
  }
}

export const missionsService = new MissionsService();
