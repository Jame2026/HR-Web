import { Request } from 'express';
import { loadDay } from './self-attendance.service.js';
import { outsideMediaEntry } from './outside-checkout-rules.js';
import { syncSplitDayAttendance } from './split-day-attendance.service.js';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { getModuleAccess, requireModuleAccess, assertRecordAccess, employeeScopeWhere, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ValidationError, NotFoundError, ForbiddenError } from '../../../utils/http-error.js';
import { uuidSchema, EMPLOYEE_SELECT } from '../../../validators/missions.validator.js';
import type { ListOutsideQuery, CreateOutsideDTO, CheckInDTO, CheckOutDTO } from '../validators/working-outside.validator.js';

/** The acting account, so the early-out rule can read the role that owns it. */
function reasonActor(req: Request) {
  return { userId: req.user?.id ?? null, email: req.user?.email ?? null };
}

function appendDescriptionLine(existing: string | null | undefined, line: string): string {
  return existing ? `${existing}\n\n${line}` : line;
}

function checkInReasonPatch(reason: string | null, existingDescription: string | null, hasRecordId: boolean) {
  if (!reason) return {};
  if (!hasRecordId) return { title: reason, description: reason };
  return { description: appendDescriptionLine(existingDescription, `Check-in reason: ${reason}`) };
}

function outsideMediaUrls(attachment?: { name: string; url: string }, mediaUrls?: string[]) {
  if (attachment) return [outsideMediaEntry(attachment)];
  return mediaUrls;
}

async function resolveEmployeeId(value: string): Promise<string> {
  if (uuidSchema.safeParse(value).success) return value;
  const emp = await prisma.employees.findFirst({
    where: { employee_code: value, deleted_at: null },
    select: { id: true },
  });
  if (!emp) throw new NotFoundError(`Employee with code '${value}' not found`);
  return emp.id;
}

export function serializeWorkingOutside(row: any) {
  const {
    employees_working_outside_employee_idToemployees: emp,
    employees_working_outside_assigned_byToemployees: by,
    ...rest
  } = row;
  let workDate = '';
  if (rest.work_date) {
    const date = typeof rest.work_date === 'string' ? rest.work_date : rest.work_date.toISOString();
    workDate = date.slice(0, 10);
  }
  return {
    ...rest,
    assigned_to: rest.employee_id,
    from_date: workDate,
    to_date: workDate,
    work_status: rest.work_status ?? 'pending',
    work_lat: rest.work_lat != null ? Number(rest.work_lat) : null,
    work_lng: rest.work_lng != null ? Number(rest.work_lng) : null,
    work_check_out_lat: rest.work_check_out_lat != null ? Number(rest.work_check_out_lat) : null,
    work_check_out_lng: rest.work_check_out_lng != null ? Number(rest.work_check_out_lng) : null,
    employees: emp ?? undefined,
    assigned_by_employee: by ?? undefined,
  };
}

async function findEmployeeForOutsideAction(
  db: Prisma.TransactionClient,
  dto: { employee_code?: string; employee_id?: string },
): Promise<{ id: string; branch_id: string | null }> {
  const where = dto.employee_id
    ? { id: dto.employee_id, deleted_at: null }
    : { employee_code: dto.employee_code, deleted_at: null };
  const emp = await db.employees.findFirst({
    where,
    select: { id: true, branch_id: true },
  });
  if (!emp) {
    const label = dto.employee_code ? `with code '${dto.employee_code}' ` : '';
    throw new NotFoundError(`Employee ${label}not found`);
  }
  return emp;
}

async function loadOutsideRecord(
  dto: { record_id?: string; employee_code?: string; employee_id?: string; reason?: string | null },
  access: ModuleAccess,
  forStatus?: 'checked_in',
  db: Prisma.TransactionClient = prisma,
) {
  if (dto.record_id) {
    if (!uuidSchema.safeParse(dto.record_id).success) throw new ValidationError('Invalid record ID');
    const record = await db.working_outside.findFirst({
      where: { id: dto.record_id, deleted_at: null },
      include: { employees_working_outside_employee_idToemployees: { select: { id: true, branch_id: true } } },
    });
    if (!record) throw new NotFoundError('Working outside record not found');
    const emp = record.employees_working_outside_employee_idToemployees;
    const owner = { employeeId: emp.id, branchId: emp.branch_id };
    assertRecordAccess(access, owner);
    return { record, owner };
  }
  const emp = await findEmployeeForOutsideAction(db, dto);
  const owner = { employeeId: emp.id, branchId: emp.branch_id };
  // Check branch/module scope before the legacy check-in flow can create a record.
  assertRecordAccess(access, owner);
  const record = await db.working_outside.findFirst({
    where: {
      employee_id: emp.id, deleted_at: null,
      work_status: 'checked_in',
    },
    orderBy: { created_at: 'desc' },
  });
  if (record && forStatus === 'checked_in') return { record, owner };
  if (record) throw new ValidationError('You are already checked in. Check out before starting another session.');
  if (forStatus === 'checked_in') {
    throw new NotFoundError(`No checked-in outside work record found for '${dto.employee_code}'. Please check in first.`);
  }
  // A guided check-in supplies its reason; it becomes the session title so the record and
  // its details show why the employee was outside. Without one, keep the legacy title.
  const reason = dto.reason?.trim() || null;
  const created = await db.working_outside.create({
    data: {
      employee_id: emp.id, assigned_by: emp.id, title: reason ?? 'Working Outside',
      description: reason, work_type: 'Outside Work', work_status: null, status: 'in_progress',
      created_at: new Date(), updated_at: new Date(),
    },
  });
  return { record: created, owner };
}

export class WorkingOutsideService {
  async create(req: Request, dto: CreateOutsideDTO) {
    const requestApproval = dto.requestApproval === true;
    const access = requestApproval
      ? await getModuleAccess(req, 'attendance')
      : await requireModuleAccess(req, 'working-outside');
    let mayAssignRequestForAnotherEmployee = false;
    if (requestApproval) {
      const assignment = await prisma.user_role_assignments.findFirst({
        where: {
          deleted_at: null,
          OR: [
            { user_id: req.user!.id },
            ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : []),
          ],
        },
        select: { app_roles: { select: { is_admin: true } } },
        orderBy: { updated_at: 'desc' },
      });
      mayAssignRequestForAnotherEmployee = access.global || Boolean(assignment?.app_roles?.is_admin);
    }
    const employeeId = requestApproval && !mayAssignRequestForAnotherEmployee
      ? req.user?.employeeId
      : dto.employeeId;
    if (!employeeId) throw new ForbiddenError('Your employee profile is required to submit an outside-work request');
    if (requestApproval && !mayAssignRequestForAnotherEmployee && dto.employeeId !== employeeId) {
      throw new ForbiddenError('Outside-work requests can only be submitted for your own employee profile');
    }

    const employee = await prisma.employees.findFirst({
      where: { id: employeeId, deleted_at: null },
      select: { id: true, branch_id: true },
    });
    if (!employee) throw new NotFoundError('Employee not found');
    assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, {
      allowOwn: requestApproval && !mayAssignRequestForAnotherEmployee,
    });

    const row = await prisma.working_outside.create({
      data: {
        employee_id: employee.id,
        assigned_by: req.user?.employeeId ?? employee.id,
        branch_id: employee.branch_id,
        work_type: 'Outside Work',
        title: dto.title,
        description: dto.description ?? null,
        work_date: new Date(`${dto.workDate}T00:00:00.000Z`),
        status: requestApproval ? 'blocked' : 'in_progress',
        work_status: null,
        work_address: dto.address ?? null,
        work_lat: dto.latitude ?? null,
        work_lng: dto.longitude ?? null,
        work_accuracy_m: dto.accuracyM ?? null,
        created_by: req.user?.id ?? null,
      },
      select: { id: true },
    });
    return row;
  }

  async list(req: Request, query: ListOutsideQuery) {
    const access = await getModuleAccess(req, 'working-outside');
    const resolvedId = query.employeeId ? await resolveEmployeeId(query.employeeId) : undefined;
    let statusFilter: { work_status?: string | null } = {};
    if (query.work_status) statusFilter = { work_status: query.work_status === 'pending' ? null : query.work_status };
    const rows = await prisma.working_outside.findMany({
      where: {
        deleted_at: null,
        ...(resolvedId ? { employee_id: resolvedId } : {}),
        ...statusFilter,
        employees_working_outside_employee_idToemployees: employeeScopeWhere(access),
      },
      orderBy: { created_at: 'desc' }, take: 500,
      include: {
        employees_working_outside_employee_idToemployees: { select: EMPLOYEE_SELECT },
        employees_working_outside_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true } },
      },
    });
    return rows.map(serializeWorkingOutside);
  }

  async checkIn(req: Request, dto: CheckInDTO) {
    const access = await getModuleAccess(req, 'working-outside');
    return prisma.$transaction(async tx => {
      if (dto.record_id) {
        const target = await tx.working_outside.findFirst({
          where: { id: dto.record_id, deleted_at: null },
          select: { employee_id: true },
        });
        if (!target) throw new NotFoundError('Working outside employee or record not found');
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`working-outside-check-in:${target.employee_id}`}))`;
      } else {
        const target = await findEmployeeForOutsideAction(tx, dto);
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`working-outside-check-in:${target.id}`}))`;
      }
      const { record, owner } = await loadOutsideRecord(dto, access, undefined, tx);
      if (['blocked', 'pending', 'pending_approval', 'cancelled', 'rejected', 'done'].includes(record.status)) throw new ValidationError('This request is awaiting approval or is no longer available for check-in');
      const active = await tx.working_outside.findFirst({ where: { employee_id: owner.employeeId, deleted_at: null, work_status: 'checked_in' } });
      if (active) throw new ValidationError('You are already checked in. Check out before starting another session.');
      if (record.work_status && record.work_status !== 'pending') throw new ValidationError('This outside-work record can no longer be checked in');
      assertRecordAccess(access, owner);
      // A guided check-in reason overrides the placeholder auto-created title.
      const reason = dto.reason?.trim() || null;
      const mediaUrls = outsideMediaUrls(dto.attachment, dto.media_urls);
      const result = await tx.working_outside.updateMany({
        where: { id: record.id, deleted_at: null, OR: [{ work_status: null }, { work_status: 'pending' }] },
        data: {
          work_status: 'checked_in', work_checked_in_at: new Date(),
          ...checkInReasonPatch(reason, record.description, Boolean(dto.record_id)),
          work_lat: dto.latitude, work_lng: dto.longitude,
          work_accuracy_m: dto.accuracy_m ?? null, work_address: dto.address ?? null,
          work_image_url: dto.image_url ?? null,
          ...(mediaUrls ? { work_media_urls: mediaUrls } : {}),
          updated_at: new Date(),
        },
      });
      if (result.count !== 1) throw new ValidationError('Outside-work record was already checked in or completed');
      const updated = await tx.working_outside.findUnique({
        where: { id: record.id },
        include: {
          employees_working_outside_employee_idToemployees: { select: EMPLOYEE_SELECT },
          employees_working_outside_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true } },
        },
      });
      if (!updated) throw new NotFoundError('Working outside record not found');
      await syncSplitDayAttendance(tx, owner.employeeId, 'check_in', dto, updated, updated.work_checked_in_at!, reasonActor(req));
      return serializeWorkingOutside(updated);
    });
  }

  async checkOut(req: Request, dto: CheckOutDTO) {
    const access = await getModuleAccess(req, 'working-outside');
    return prisma.$transaction(async tx => {
      const { record, owner } = await loadOutsideRecord(dto, access, 'checked_in', tx);
      if (record.work_status !== 'checked_in') throw new ValidationError('Must check in first');
      assertRecordAccess(access, owner);
      // Match office checkout lock order before locking the outside session row.
      const now = new Date();
      const { ctx } = await loadDay(owner.employeeId, now);
      const attendanceLock = `check-in:${owner.employeeId}:${ctx.date}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${attendanceLock}))`;
      const mediaUrls = outsideMediaUrls(dto.attachment, dto.media_urls);
      const descriptionPatch = dto.reason
        ? { description: appendDescriptionLine(record.description, `Checkout reason: ${dto.reason.replace(/\s+/g, ' ')}`) }
        : {};
      const result = await tx.working_outside.updateMany({
        where: { id: record.id, deleted_at: null, work_status: 'checked_in' },
        data: {
          work_status: 'checked_out', work_checked_out_at: now,
          ...descriptionPatch,
          work_check_out_lat: dto.latitude, work_check_out_lng: dto.longitude,
          work_check_out_accuracy_m: dto.accuracy_m ?? null, work_check_out_address: dto.address ?? null,
          work_check_out_image_url: dto.image_url ?? null,
          ...(mediaUrls ? { work_check_out_media_urls: mediaUrls } : {}),
          status: 'done', updated_at: now,
        },
      });
      if (result.count !== 1) throw new ValidationError('Outside-work record is no longer checked in');
      const updated = await tx.working_outside.findUnique({
        where: { id: record.id },
        include: {
          employees_working_outside_employee_idToemployees: { select: EMPLOYEE_SELECT },
          employees_working_outside_assigned_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true } },
        },
      });
      if (!updated) throw new NotFoundError('Working outside record not found');
      await syncSplitDayAttendance(tx, owner.employeeId, 'check_out', dto, updated, updated.work_checked_out_at!, reasonActor(req));
      return serializeWorkingOutside(updated);
    });
  }

  async delete(req: Request, id: string) {
    const access = await getModuleAccess(req, 'working-outside');
    const { record, owner } = await loadOutsideRecord({ record_id: id }, access);
    assertRecordAccess(access, owner, { allowOwn: false });
    await prisma.working_outside.update({
      where: { id: record.id },
      data: { deleted_at: new Date(), deleted_by: req.user?.email ?? req.user?.id ?? null, updated_at: new Date() },
    });
    return { id: record.id };
  }
}

export const workingOutsideService = new WorkingOutsideService();
