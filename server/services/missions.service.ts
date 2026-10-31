import { Request } from 'express';
import { prisma } from '../config/database.js';
import { getModuleAccess, assertRecordAccess, employeeScopeWhere } from '../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from './module-access-policy.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import {
  EMPLOYEE_SELECT, serializeTask, loadTask, parseDate, uuidSchema,
  type ListMissionsQuery,
  type MissionCreateDTO, type MissionUpdateDTO,
} from '../validators/missions.validator.js';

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
  async listMissions(req: Request, query: ListMissionsQuery) {
    const access = await getModuleAccess(req, 'missions');
    const outsideFilter = query.is_outside_work === 'any' ? {} : { is_outside_work: query.is_outside_work === 'true' };
    const resolvedId = query.employeeId ? await resolveEmployeeId(query.employeeId) : undefined;
    const rows = await prisma.tasks.findMany({
      where: {
        deleted_at: null, ...outsideFilter,
        ...(resolvedId ? { assigned_to: resolvedId } : {}),
        ...(query.status ? { status: query.status } : {}),
        employees_tasks_assigned_toToemployees: employeeScopeWhere(access),
      },
      orderBy: { created_at: 'desc' }, take: 500,
      include: { employees_tasks_assigned_toToemployees: { select: EMPLOYEE_SELECT } },
    });
    return rows.map(serializeTask);
  }

  async getMission(req: Request, id: string) {
    const { task, owner } = await loadTask(id);
    const access = await getModuleAccess(req, 'missions');
    if (!canAccessRecord(access, owner)) throw new ForbiddenError();
    const full = await prisma.tasks.findFirst({
      where: { id: task.id },
      include: {
        employees_tasks_assigned_toToemployees: { select: EMPLOYEE_SELECT },
        employees_tasks_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true } },
      },
    });
    return serializeTask(full);
  }

  async createMission(req: Request, dto: MissionCreateDTO) {
    const access = await getModuleAccess(req, 'missions');
    const resolvedAssignedTo = await resolveEmployeeId(dto.assigned_to);
    const target = await prisma.employees.findFirst({
      where: { id: resolvedAssignedTo, deleted_at: null },
      select: { id: true, branch_id: true },
    });
    if (!target) throw new NotFoundError('Employee not found');
    if (target.id !== access.employeeId) {
      assertRecordAccess(access, { employeeId: target.id, branchId: target.branch_id }, { allowOwn: false });
    }
    const resolvedAssignedBy = dto.assigned_by ? await resolveEmployeeId(dto.assigned_by) : access.employeeId;
    if (!resolvedAssignedBy) throw new ValidationError('Cannot determine assigned_by');
    return prisma.tasks.create({
      data: {
        assigned_to: target.id, assigned_by: resolvedAssignedBy,
        title: dto.title, description: dto.description ?? null,
        status: dto.status, priority: dto.priority,
        is_outside_work: dto.is_outside_work,
        due_date: dto.due_date ? parseDate(dto.due_date) : null,
        created_at: new Date(), updated_at: new Date(),
      },
    });
  }

  async updateMission(req: Request, id: string, dto: MissionUpdateDTO) {
    const { task, owner } = await loadTask(id);
    const access = await getModuleAccess(req, 'missions');
    assertRecordAccess(access, owner);
    return prisma.tasks.update({
      where: { id: task.id },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.priority !== undefined && { priority: dto.priority }),
        ...(dto.is_outside_work !== undefined && { is_outside_work: dto.is_outside_work }),
        ...(dto.due_date !== undefined && { due_date: dto.due_date ? parseDate(dto.due_date) : null }),
        ...(dto.completed_at !== undefined && { completed_at: dto.completed_at ? parseDate(dto.completed_at) : null }),
        updated_at: new Date(),
      },
    });
  }

  async deleteMission(req: Request, id: string) {
    const { task, owner } = await loadTask(id);
    const access = await getModuleAccess(req, 'missions');
    assertRecordAccess(access, owner, { allowOwn: false });
    await prisma.tasks.update({
      where: { id: task.id },
      data: { deleted_at: new Date(), deleted_by: req.user?.email ?? req.user?.id ?? null, updated_at: new Date() },
    });
    return { id: task.id };
  }
}

export const missionsService = new MissionsService();
