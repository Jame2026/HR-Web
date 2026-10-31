import { Request } from 'express';
import { prisma } from '../config/database.js';
import { getModuleAccess, assertRecordAccess, employeeScopeWhere } from '../middleware/guards/module-access.middleware.js';
import { ValidationError, NotFoundError } from '../utils/http-error.js';
import { uuidSchema, EMPLOYEE_SELECT, serializeTask, loadTask } from '../validators/missions.validator.js';
import type { ListOutsideQuery, CheckInDTO, CheckOutDTO } from '../validators/working-outside.validator.js';

async function resolveEmployeeId(value: string): Promise<string> {
  if (uuidSchema.safeParse(value).success) return value;
  const emp = await prisma.employees.findFirst({
    where: { employee_code: value, deleted_at: null },
    select: { id: true },
  });
  if (!emp) throw new NotFoundError(`Employee with code '${value}' not found`);
  return emp.id;
}

async function loadOutsideRecord(dto: { record_id?: string; employee_code?: string }, forStatus?: 'checked_in') {
  if (dto.record_id) return loadTask(dto.record_id);
  const emp = await prisma.employees.findFirst({
    where: { employee_code: dto.employee_code, deleted_at: null },
    select: { id: true, branch_id: true },
  });
  if (!emp) throw new NotFoundError(`Employee with code '${dto.employee_code}' not found`);
  const task = await prisma.tasks.findFirst({
    where: {
      assigned_to: emp.id, is_outside_work: true, deleted_at: null,
      ...(forStatus ? { work_status: forStatus } : { work_status: null }),
    },
    orderBy: { created_at: 'desc' },
  });
  if (task) return { task, owner: { employeeId: emp.id, branchId: emp.branch_id } };
  if (forStatus === 'checked_in') {
    throw new NotFoundError(`No checked-in outside work record found for '${dto.employee_code}'. Please check in first.`);
  }
  const created = await prisma.tasks.create({
    data: {
      assigned_to: emp.id, assigned_by: emp.id, title: 'Working Outside',
      is_outside_work: true, work_status: null, status: 'in_progress',
      created_at: new Date(), updated_at: new Date(),
    },
  });
  return { task: created, owner: { employeeId: emp.id, branchId: emp.branch_id } };
}

export class WorkingOutsideService {
  async list(req: Request, query: ListOutsideQuery) {
    const access = await getModuleAccess(req, 'working-outside');
    const resolvedId = query.employeeId ? await resolveEmployeeId(query.employeeId) : undefined;
    const statusFilter = query.work_status === 'pending'
      ? { work_status: null }
      : query.work_status
      ? { work_status: query.work_status }
      : {};
    const rows = await prisma.tasks.findMany({
      where: {
        deleted_at: null, is_outside_work: true,
        ...(resolvedId ? { assigned_to: resolvedId } : {}),
        ...statusFilter,
        employees_tasks_assigned_toToemployees: employeeScopeWhere(access),
      },
      orderBy: { created_at: 'desc' }, take: 500,
      include: { employees_tasks_assigned_toToemployees: { select: EMPLOYEE_SELECT } },
    });
    return rows.map(serializeTask);
  }

  async checkIn(req: Request, dto: CheckInDTO) {
    const { task, owner } = await loadOutsideRecord(dto);
    if (!task.is_outside_work) throw new ValidationError('Not a working outside record');
    if (task.work_status === 'checked_in') throw new ValidationError('Already checked in');
    const access = await getModuleAccess(req, 'working-outside');
    assertRecordAccess(access, owner);
    const updated = await prisma.tasks.update({
      where: { id: task.id },
      data: {
        work_status: 'checked_in', work_checked_in_at: new Date(),
        work_lat: dto.latitude, work_lng: dto.longitude,
        work_accuracy_m: dto.accuracy_m ?? null, work_address: dto.address ?? null,
        work_image_url: dto.image_url ?? null,
        ...(dto.media_urls ? { work_media_urls: dto.media_urls } : {}),
        updated_at: new Date(),
      },
    });
    return serializeTask({ ...updated, employees_tasks_assigned_toToemployees: undefined, employees_tasks_assigned_byToemployees: undefined });
  }

  async checkOut(req: Request, dto: CheckOutDTO) {
    const { task, owner } = await loadOutsideRecord(dto, 'checked_in');
    if (!task.is_outside_work) throw new ValidationError('Not a working outside record');
    if (task.work_status !== 'checked_in') throw new ValidationError('Must check in first');
    const access = await getModuleAccess(req, 'working-outside');
    assertRecordAccess(access, owner);
    const updated = await prisma.tasks.update({
      where: { id: task.id },
      data: {
        work_status: 'checked_out', work_checked_out_at: new Date(),
        work_check_out_lat: dto.latitude, work_check_out_lng: dto.longitude,
        work_check_out_accuracy_m: dto.accuracy_m ?? null, work_check_out_address: dto.address ?? null,
        work_check_out_image_url: dto.image_url ?? null,
        ...(dto.media_urls ? { work_check_out_media_urls: dto.media_urls } : {}),
        status: 'done', completed_at: new Date(), updated_at: new Date(),
      },
    });
    return serializeTask({ ...updated, employees_tasks_assigned_toToemployees: undefined, employees_tasks_assigned_byToemployees: undefined });
  }
}

export const workingOutsideService = new WorkingOutsideService();
