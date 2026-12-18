import { canFileForEmployee } from '../../../../services/request-access-policy.js';
import type { Router } from 'express';
import { z } from 'zod';
import { readApprovalState, getApprovalDecisionRole } from '../../../approval-flows/approval-flow.service.js';
import { loadAttendanceDay } from '../../services/self-attendance-context.js';
import { attachLeaveToRecords, loadHolidayDates } from '../../services/attendance-leave-calendar.js';
import { adjustmentSchedule } from '../../services/time-request-calculation.js';
import { legacyTimeRequestVoids } from '../../services/time-request-voids.js';
import { prisma } from '../../../../config/database.js';
import { getRequestAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { pendingPunches, approvalApproverNames, canViewApproval, include, listFilters, listScope, serialize } from './time-request-shared.js';

function dateRangeWhere(startDate?: string, endDate?: string) {
  return {
    ...(startDate ? { gte: new Date(`${startDate}T00:00:00.000Z`) } : {}),
    ...(endDate ? { lte: new Date(`${endDate}T00:00:00.000Z`) } : {}),
  };
}

export function registerTimeRequestReadRoutes(router: Router) {
  router.get('/', async (req, res, next) => {
    try {
      const input = listFilters.safeParse(req.query);
      if (!input.success) throw new ValidationError('Invalid time-request filters');
      const access = await getRequestAccess(req, 'attendance');
      const scope = await listScope(access, req.user!.id);
      const where: any = { deleted_at: null, ...scope };
      if (input.data.branchId && access.global) where.branch_id = input.data.branchId;
      const status = input.data.status;
      if (status && status !== 'all') where.status = status === 'voided' ? { in: ['voided', 'cancelled'] } : status;
      if (input.data.startDate || input.data.endDate) where.date = dateRangeWhere(input.data.startDate, input.data.endDate);
      const rows = await prisma.time_requests.findMany({ where, include, orderBy: { created_at: 'desc' } });
      const voids = await legacyTimeRequestVoids(rows.filter(row => row.status === 'cancelled').map(row => row.id));
      const requests = rows.map(row => voids.has(row.id) ? { ...row, status: 'voided' } : row)
        .filter(row => !status || status === 'all' || row.status === status);
      const approvals = await prisma.approval_instances.findMany({
        where: { module: 'time_request', request_id: { in: requests.map(request => request.id) } },
        select: {
          id: true, request_id: true, status: true, version: true, flow_snapshot: true, decisions: true,
          participant_user_ids: true, requester_user_ids: true, module: true, employee_id: true,
        },
      });
      const approvalsByRequest = new Map(approvals.map(approval => [approval.request_id, approval]));
      const user = req.user!;
      return res.json({ success: true, data: requests.map(request => {
        const approval = approvalsByRequest.get(request.id);
        const state = approval?.status === 'pending' && request.status === 'pending' ? readApprovalState(approval) : null;
        const canDecide = Boolean(approval && state &&
          getApprovalDecisionRole(approval, state.snapshot, state.stage, { userId: user.id, employeeId: user.employeeId ?? null }));
        return {
          ...serialize(request),
          approval_instance_id: approval?.id ?? null,
          can_view_approval: canViewApproval(approval, user.id, access),
          approval_approver_names: approval ? approvalApproverNames(approval) : [],
          ...(approval && canDecide && { approval_decision_version: approval.version }),
        };
      }) });
    } catch (error) { next(error); }
  });

  router.get('/schedule', async (req, res, next) => {
    try {
      const input = z.object({ employeeId: z.uuid(), date: z.iso.date() }).safeParse(req.query);
      if (!input.success) throw new ValidationError('Invalid schedule filters');
      const { employeeId, date } = input.data;
      const access = await getRequestAccess(req, 'attendance');
      const employee = await prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true, branch_id: true, reports_to: true, head_of_department_id: true } });
      if (!employee) throw new NotFoundError('Employee not found');
      if (!canFileForEmployee(access, employee)) throw new ForbiddenError('Schedule access denied');
      const attendance = await prisma.attendance_records.findFirst({ where: { employee_id: employeeId, date: new Date(`${date}T00:00:00Z`), deleted_at: null }, select: { work_location_id: true } });
      const { ctx, assignmentRules } = await loadAttendanceDay(employeeId, date, prisma, attendance?.work_location_id);
      const [{ rows: [day] }, holidays, pending] = await Promise.all([
        attachLeaveToRecords([{ employee_id: employeeId, date }], { employeeIds: [employeeId], from: date, to: date, branchId: employee.branch_id }),
        loadHolidayDates(date, date, employee.branch_id),
        pendingPunches(prisma, employeeId, new Date(`${date}T00:00:00Z`)),
      ]);
      return res.json({ success: true, data: {
        ...adjustmentSchedule(ctx, assignmentRules), leave: day?.leave ?? null, isHoliday: holidays.has(date), pending,
      } });
    } catch (error) { next(error); }
  });
}
