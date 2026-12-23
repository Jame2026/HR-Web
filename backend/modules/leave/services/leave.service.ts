import { LeaveRepository, leaveRepository } from '../repositories/leave.repository.js';
import { CreateLeaveDTO } from '../validators/leave.validator.js';
import { AppError, NotFoundError } from '../../../utils/http-error.js';
import { UnitOfWork, unitOfWork } from '../../../models/unit-of-work.js';
import { prisma } from '../../../config/database.js';
import { calculateScheduledAnnualLeave } from './annual-leave-schedule.js';
import { attachApprovers, attachRecorders } from './leave-approver-lookup.js';
import { decodeLeaveText } from './leave-text.js';
import { assertLeaveYearOpen } from './annual-leave-year-lock.js';
import { assertAdvanceNotice, assertLeaveTypeAllowed, cleanLeaveReason, followsWorkSchedule, inclusiveCalendarDays } from '../policies/leave-type-rules.js';
import { assertLeaveBalanceAllowed } from '../policies/leave-balance-policy.js';
import { prepareLeaveFlowApproval, startLeaveFlowApproval } from './leave-flow-approval.js';
import { loadApprovalListFields } from '../../approval-flows/services/approval-list-fields.js';

export interface LeaveListViewer {
  canReadRequests?: boolean;
  userId: string;
  employeeId: string | null;
  isSuperAdmin: boolean;
}

export class LeaveService {
  constructor(
    private readonly leaveRepo: LeaveRepository = leaveRepository,
    private readonly uow: UnitOfWork = unitOfWork
  ) {}

  async applyLeave(employeeId: string, dto: CreateLeaveDTO, creatorUserId: string | null) {
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);

    if (startDate > endDate) {
      throw new AppError('Start date cannot be after end date', 400);
    }

    const [type, employee] = await Promise.all([
      prisma.leave_types.findFirst({ where: { id: dto.leaveTypeId, is_active: true }, select: { name: true, code: true, is_active: true, eligible_for: true, excluded_contract_types: true, request_in_advance: true, rate: true, policy_config: true } }),
      prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { gender: true, contract_type: true, employment_type: true, employee_level: true, hiring_status: true, status: true, branch_id: true } }),
    ]);
    if (!type) throw new NotFoundError('Leave type not found');
    if (!employee) throw new NotFoundError('Employee not found');
    assertLeaveTypeAllowed(type, employee);
    const isAnnual = ['annual', 'annual leave', 'al'].includes(type.name.trim().toLowerCase()) || ['annual', 'al'].includes(type.code.trim().toLowerCase());
    if (dto.period && !isAnnual) throw new AppError('Leave periods are supported for annual leave only', 400);
    const period = isAnnual ? dto.period ?? 'daily' : undefined;
    const scheduledDays = followsWorkSchedule(type.code) && followsWorkSchedule(type.name) ? (await calculateScheduledAnnualLeave({ employee_id: employeeId, start_date: dto.startDate.slice(0, 10), end_date: dto.endDate.slice(0, 10), period: period ?? 'daily', start_minute: dto.start_minute, end_minute: dto.end_minute })).days : undefined;
    assertAdvanceNotice(type, { ownRequest: true, startDate: dto.startDate, days: scheduledDays ?? inclusiveCalendarDays(dto.startDate, dto.endDate) });

    return this.uow.execute(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.employees WHERE id = ${employeeId}::uuid FOR UPDATE`;
      await assertLeaveYearOpen(tx, employeeId, [startDate, endDate]);
      const overlaps = await this.leaveRepo.findOverlapping(employeeId, startDate, endDate, tx);
      if (overlaps.length > 0) {
        throw new AppError('You already have a pending or approved leave in this date range', 409);
      }
      const leaveType = await tx.leave_types.findFirst({ where: { id: dto.leaveTypeId, is_active: true }, select: { name: true } });
      if (!leaveType) throw new NotFoundError('Leave type not found');
      const effectiveDays = scheduledDays ?? inclusiveCalendarDays(dto.startDate, dto.endDate);
      await assertLeaveBalanceAllowed(tx, {
        employeeId,
        leaveTypeInput: dto.leaveTypeId,
        startDate: dto.startDate,
        endDate: dto.endDate,
        days: effectiveDays,
      });
      const prepared = await prepareLeaveFlowApproval(tx, { employeeId, branchId: employee.branch_id, creatorUserId, days: effectiveDays });
      const created = await this.leaveRepo.create({
        employee_id: employeeId,
        leave_type: leaveType.name,
        start_date: startDate,
        end_date: endDate,
        days: effectiveDays,
        ...(period ? { period, start_minute: period === 'hourly' ? dto.start_minute : null, end_minute: period === 'hourly' ? dto.end_minute : null } : {}),
        reason: cleanLeaveReason(dto.reason),
        status: 'pending',
      } as any, tx);
      await startLeaveFlowApproval(tx, prepared, created);
      return created;
    });
  }

  async listLeaves(branchId?: string, employeeId?: string, includeDeleted = false, viewer?: LeaveListViewer, extraLeaveIds: string[] = []) {
    const employeeIds = employeeId?.split(',').map((id) => id.trim()).filter(Boolean) || [];
    const employeeFilter = employeeIds.length > 1 ? { in: employeeIds } : employeeIds[0];
    const rows = await prisma.leave_requests.findMany({
      where: {
        ...(includeDeleted ? {} : { deleted_at: null }),
        ...(branchId ? { employees: { branch_id: branchId } } : {}),
        ...(employeeIds.length && extraLeaveIds.length
          ? { OR: [{ employee_id: employeeFilter }, { id: { in: extraLeaveIds } }] }
          : employeeIds.length ? { employee_id: employeeFilter } : {}),
      },
      orderBy: { created_at: 'desc' },
      include: { employees: { select: {
        id: true, first_name: true, last_name: true, display_name: true, full_name: true,
        role: true, division: true, department: true, position: true, avatar_url: true, email: true,
        branch_id: true, code_bu: true, branches: { select: { name: true } },
        reports_to: true, line_manager: true, head_of_department: true,
        head_of_department_id: true, leave_approval_condition: true, employee_code: true,
        biometric_user_id: true,
      } } },
    });
    const [approvalFields, recorded, approved] = await Promise.all([
      viewer ? loadApprovalListFields(prisma, 'leave', rows.map((row) => row.id), viewer) : new Map(),
      attachRecorders(rows.map(({ id, status }) => ({ id, status }))),
      attachApprovers(rows.map(({ id }) => ({ id }))),
    ]);
    return rows.map((row, index) => ({
      ...row,
      reason: decodeLeaveText(row.reason),
      ...(approvalFields.get(row.id) ?? { managed_by_global_approval: false }),
      recorded_by: recorded[index].recorded_by,
      approvers: approved[index].approvers,
    }));
  }
}

export const leaveService = new LeaveService();
