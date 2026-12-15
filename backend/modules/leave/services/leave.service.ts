import { LeaveRepository, leaveRepository } from '../repositories/leave.repository.js';
import { CreateLeaveDTO } from '../validators/leave.validator.js';
import { AppError, NotFoundError } from '../../../utils/http-error.js';
import { UnitOfWork, unitOfWork } from '../../../models/unit-of-work.js';
import { prisma } from '../../../config/database.js';
import { calculateScheduledAnnualLeave } from './annual-leave-schedule.js';
import { attachApprovers, attachRecorders } from './leave-approver-lookup.js';
import { decodeLeaveText } from './leave-text.js';
import { assertLeaveYearOpen } from './annual-leave-year-lock.js';
import { assertLeaveTypeAllowed, cleanLeaveReason, inclusiveCalendarDays } from '../policies/leave-type-rules.js';
import { assertLeaveBalanceAllowed } from '../policies/leave-balance-policy.js';

export class LeaveService {
  constructor(
    private readonly leaveRepo: LeaveRepository = leaveRepository,
    private readonly uow: UnitOfWork = unitOfWork
  ) {}

  async applyLeave(employeeId: string, dto: CreateLeaveDTO) {
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);

    if (startDate > endDate) {
      throw new AppError('Start date cannot be after end date', 400);
    }

    const [type, employee] = await Promise.all([
      prisma.leave_types.findFirst({ where: { id: dto.leaveTypeId, is_active: true }, select: { name: true, code: true, is_active: true, eligible_for: true, excluded_contract_types: true, request_in_advance: true } }),
      prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { gender: true, contract_type: true } }),
    ]);
    if (!type) throw new NotFoundError('Leave type not found');
    if (!employee) throw new NotFoundError('Employee not found');
    assertLeaveTypeAllowed(type, employee, { ownRequest: true, startDate: dto.startDate });
    const isAnnual = ['annual', 'annual leave', 'al'].includes(type.name.trim().toLowerCase()) || ['annual', 'al'].includes(type.code.trim().toLowerCase());
    if (dto.period && !isAnnual) throw new AppError('Leave periods are supported for annual leave only', 400);
    const period = isAnnual ? dto.period ?? 'daily' : undefined;
    const fractionalDays = period ? (await calculateScheduledAnnualLeave({ employee_id: employeeId, start_date: dto.startDate.slice(0, 10), end_date: dto.endDate.slice(0, 10), period, start_minute: dto.start_minute, end_minute: dto.end_minute })).days : undefined;

    return this.uow.execute(async (tx) => {
      // Serialize requests per employee before checking overlap so simultaneous
      // submissions cannot both pass the check and create duplicate leave.
      await tx.$queryRaw`SELECT id FROM public.employees WHERE id = ${employeeId}::uuid FOR UPDATE`;
      await assertLeaveYearOpen(tx, employeeId, [startDate, endDate]);
      const overlaps = await this.leaveRepo.findOverlapping(employeeId, startDate, endDate, tx);
      if (overlaps.length > 0) {
        throw new AppError('You already have a pending or approved leave in this date range', 409);
      }
      const leaveType = await tx.leave_types.findFirst({ where: { id: dto.leaveTypeId, is_active: true }, select: { name: true } });
      if (!leaveType) throw new NotFoundError('Leave type not found');
      const effectiveDays = fractionalDays ?? inclusiveCalendarDays(dto.startDate, dto.endDate);
      await assertLeaveBalanceAllowed(tx, {
        employeeId,
        leaveTypeInput: dto.leaveTypeId,
        startDate: dto.startDate,
        endDate: dto.endDate,
        days: effectiveDays,
      });
      return this.leaveRepo.create({
        employee_id: employeeId,
        leave_type: leaveType.name,
        start_date: startDate,
        end_date: endDate,
        days: effectiveDays,
        ...(period ? { period, start_minute: period === 'hourly' ? dto.start_minute : null, end_minute: period === 'hourly' ? dto.end_minute : null } : {}),
        reason: cleanLeaveReason(dto.reason),
        status: 'pending',
      } as any, tx);
    });
  }

  async listLeaves(branchId?: string, employeeId?: string, includeDeleted = false) {
    const employeeIds = employeeId?.split(',').map((id) => id.trim()).filter(Boolean) || [];
    const employeeFilter = employeeIds.length > 1 ? { in: employeeIds } : employeeIds[0];
    const rows = await prisma.leave_requests.findMany({
      where: { ...(includeDeleted ? {} : { deleted_at: null }), ...(employeeIds.length ? { employee_id: employeeFilter } : {}), ...(branchId ? { employees: { branch_id: branchId } } : {}) },
      orderBy: { created_at: 'desc' },
      include: { employees: { select: {
        id: true, first_name: true, last_name: true, display_name: true, full_name: true,
        role: true, department: true, position: true, avatar_url: true, email: true,
        branch_id: true, reports_to: true, line_manager: true, head_of_department: true,
        head_of_department_id: true, leave_approval_condition: true, employee_code: true,
        biometric_user_id: true,
      } } },
    });
    // Decode legacy double-escaped reasons once on read; the stored value is untouched.
    const decoded = rows.map((row) => ({ ...row, reason: decodeLeaveText(row.reason) }));
    return attachApprovers(await attachRecorders(decoded));
  }
}

export const leaveService = new LeaveService();
