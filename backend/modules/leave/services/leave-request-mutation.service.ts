import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import { prisma } from '../../../config/database.js';
import { ConflictError, NotFoundError } from '../../../utils/http-error.js';
import { leaveRepository } from '../repositories/leave.repository.js';
import { assertLeaveYearOpen } from './annual-leave-year-lock.js';
import { assertLeaveBalanceAllowed } from '../policies/leave-balance-policy.js';
import type { Actor } from '../../approval-flows/services/approval-flow.service.js';
import { notifyRequestCc } from '../../approval-flows/services/request-access.js';
import { cancelLeaveFlowApproval, completeLeaveFlowApprovalByAdministrator, prepareLeaveFlowApproval, startLeaveFlowApproval } from './leave-flow-approval.js';

export type LeaveMutationRow = { id: string; employee_id: string; status: string; reason: string | null; branchId: string | null; reportsTo: string | null; lineManager: string | null };

export class LeaveRequestMutationService {
  findEmployee(id: string) {
    return prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true, branch_id: true, reports_to: true, line_manager: true, gender: true, contract_type: true, employment_type: true, employee_level: true, hiring_status: true, status: true } });
  }
  async loadLeaves(ids: string[]): Promise<LeaveMutationRow[]> {
    const rows = await prisma.leave_requests.findMany({ where: { id: { in: ids }, deleted_at: null }, select: { id: true, employee_id: true, status: true, reason: true, start_date: true, end_date: true, employees: { select: { branch_id: true, reports_to: true, line_manager: true } } } });
    if (rows.length !== new Set(ids).size) throw new NotFoundError('Leave request not found');
    return rows.map(({ employees, ...row }) => ({ ...row, branchId: employees.branch_id, reportsTo: employees.reports_to, lineManager: employees.line_manager }));
  }
  async actorName(req: Request) {
    const employee = req.user?.employeeId ? await prisma.employees.findFirst({ where: { id: req.user.employeeId }, select: { display_name: true, full_name: true, first_name: true, last_name: true } }) : null;
    return employee?.display_name || employee?.full_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || req.user?.email || 'Unknown';
  }
  async audit(req: Request, action: string, entityId: string | null, description: string, branchId: string | null, actorNameOverride?: string) {
    try {
      const actor = actorNameOverride ?? await this.actorName(req);
      await prisma.audit_logs.create({ data: { module: 'leave', action, entity_type: 'leave_request', entity_id: entityId, branch_id: branchId, actor_name: actor, actor_role: req.user?.role || 'Staff', description } });
    } catch { /* Audit must never fail the mutation itself. */ }
  }
  create({ employeeId, leaveType, startDate, endDate, days, reason, status, period, approval }: {
    employeeId: string; leaveType: string; startDate: string; endDate: string; days: number; reason: string; status: string;
    period?: { period: string; start_minute?: number | null; end_minute?: number | null };
    approval: { creatorUserId: string | null; branchId: string | null };
  }) {
    const start = new Date(`${startDate}T00:00:00.000Z`);
    const end = new Date(`${endDate}T00:00:00.000Z`);
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.employees WHERE id = ${employeeId}::uuid FOR UPDATE`;
      await assertLeaveYearOpen(tx, employeeId, [start, end]);
      const overlaps = await leaveRepository.findOverlapping(employeeId, start, end, tx);
      if (overlaps.length > 0) {
        const conflict = overlaps[0];
        throw new ConflictError(
          `This employee already has a pending or approved leave from ${conflict.start_date.toISOString().slice(0, 10)} to ${conflict.end_date.toISOString().slice(0, 10)}`,
        );
      }
      const effectiveDays = period ? days : Math.max(1, Math.round(days));
      await assertLeaveBalanceAllowed(tx, {
        employeeId,
        leaveTypeInput: leaveType,
        startDate,
        endDate,
        days: effectiveDays,
      });
      const prepared = status === 'pending'
        ? await prepareLeaveFlowApproval(tx, { employeeId, branchId: approval.branchId, creatorUserId: approval.creatorUserId, days: effectiveDays })
        : null;
      const created = await tx.leave_requests.create({ data: {
        employee_id: employeeId, leave_type: leaveType,
        start_date: start, end_date: end,
        days: effectiveDays, reason, status,
        ...period,
      } as any });
      if (prepared) await startLeaveFlowApproval(tx, prepared, created);
      else await notifyRequestCc(tx, 'leave', created.id, approval.branchId, status, approval.creatorUserId ? [approval.creatorUserId] : []);
      return created;
    }, { maxWait: 10_000, timeout: 15_000 });
  }
  bulkDelete(ids: string[], deletedBy: string) {
    return prisma.leave_requests.updateMany({ where: { id: { in: ids }, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: deletedBy } });
  }
  async recordApprovalEvent(leaveId: string, actorEmployeeId: string, stepId: string, note: string) {
    try {
      await prisma.$executeRaw`
        INSERT INTO public.leave_decision_events (leave_request_id, actor_employee_id, idempotency_key, action, step_id, note)
        VALUES (${leaveId}::uuid, ${actorEmployeeId}::uuid, ${randomUUID()}::uuid, 'approve', ${stepId}, ${note})`;
    } catch {
      /* Approver metadata is non-critical. */
    }
  }
  async bulkApprove(ids: string[], actor: Actor) {
    const actorEmployeeId = actor.employeeId;
    const targets = await prisma.leave_requests.findMany({
      where: { id: { in: ids }, deleted_at: null },
      select: { employee_id: true, start_date: true, end_date: true },
    });
    await Promise.all(
      targets.map((target) => assertLeaveYearOpen(prisma, target.employee_id, [target.start_date, target.end_date])),
    );
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.leave_requests.updateMany({ where: { id: { in: ids }, status: { in: ['pending', 'Pending'] }, deleted_at: null }, data: { status: 'approved' } });
      for (const id of ids) await completeLeaveFlowApprovalByAdministrator(tx, id, actor, 'Bulk approved by administrator');
      return updated;
    });
    if (actorEmployeeId) {
      await Promise.all(ids.map((id) => this.recordApprovalEvent(id, actorEmployeeId, 'bulk-approve', 'Bulk approved')));
    }
    return result;
  }
  cancel(id: string, currentStatus: string, reason: string | null, actor: Actor, remark: string) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.leave_requests.updateMany({ where: { id, status: currentStatus, deleted_at: null }, data: { status: 'cancelled', reason } });
      if (updated.count) await cancelLeaveFlowApproval(tx, id, actor, remark);
      return updated;
    });
  }
  delete(id: string, deletedBy: string) {
    return prisma.leave_requests.update({ where: { id }, data: { deleted_at: new Date(), deleted_by: deletedBy } });
  }
}

export const leaveRequestMutationService = new LeaveRequestMutationService();
