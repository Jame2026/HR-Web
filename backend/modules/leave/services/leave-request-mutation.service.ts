import type { Request } from 'express';
import { prisma } from '../../../config/database.js';
import { NotFoundError } from '../../../utils/http-error.js';

export type LeaveMutationRow = { id: string; employee_id: string; status: string; reason: string | null; branchId: string | null };

export class LeaveRequestMutationService {
  findEmployee(id: string) {
    return prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true, branch_id: true } });
  }
  async loadLeaves(ids: string[]): Promise<LeaveMutationRow[]> {
    const rows = await prisma.leave_requests.findMany({ where: { id: { in: ids }, deleted_at: null }, select: { id: true, employee_id: true, status: true, reason: true, employees: { select: { branch_id: true } } } });
    if (rows.length !== new Set(ids).size) throw new NotFoundError('Leave request not found');
    return rows.map(({ employees, ...row }) => ({ ...row, branchId: employees.branch_id }));
  }
  async actorName(req: Request) {
    const employee = req.user?.employeeId ? await prisma.employees.findFirst({ where: { id: req.user.employeeId }, select: { display_name: true, full_name: true, first_name: true, last_name: true } }) : null;
    return employee?.display_name || employee?.full_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || req.user?.email || 'Unknown';
  }
  async audit(req: Request, action: string, entityId: string | null, description: string, branchId: string | null) {
    try {
      await prisma.audit_logs.create({ data: { module: 'leave', action, entity_type: 'leave_request', entity_id: entityId, branch_id: branchId, actor_name: await this.actorName(req), actor_role: req.user?.role || 'Staff', description } });
    } catch { /* Audit must never fail the mutation itself. */ }
  }
  create({ employeeId, leaveType, startDate, endDate, days, reason, status, period }: {
    employeeId: string; leaveType: string; startDate: string; endDate: string; days: number; reason: string; status: string;
    period?: { period: string; start_minute?: number | null; end_minute?: number | null };
  }) {
    return prisma.leave_requests.create({ data: {
      employee_id: employeeId, leave_type: leaveType,
      start_date: new Date(`${startDate}T00:00:00.000Z`), end_date: new Date(`${endDate}T00:00:00.000Z`),
      days: period ? days : Math.max(1, Math.round(days)), reason, status,
      ...period,
    } as any });
  }
  bulkDelete(ids: string[], deletedBy: string) {
    return prisma.leave_requests.updateMany({ where: { id: { in: ids }, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: deletedBy } });
  }
  bulkApprove(ids: string[]) {
    return prisma.leave_requests.updateMany({ where: { id: { in: ids }, status: { in: ['pending', 'Pending'] }, deleted_at: null }, data: { status: 'approved' } });
  }
  cancel(id: string, currentStatus: string, reason: string | null) {
    return prisma.leave_requests.updateMany({ where: { id, status: currentStatus, deleted_at: null }, data: { status: 'cancelled', reason } });
  }
  delete(id: string, deletedBy: string) {
    return prisma.leave_requests.update({ where: { id }, data: { deleted_at: new Date(), deleted_by: deletedBy } });
  }
}

export const leaveRequestMutationService = new LeaveRequestMutationService();
