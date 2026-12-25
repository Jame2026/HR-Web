import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../utils/http-error.js';
import { leaveRepository } from '../repositories/leave.repository.js';
import { assertLeaveYearOpen } from './annual-leave-year-lock.js';
import { assertLeaveBalanceAllowed } from '../policies/leave-balance-policy.js';
import type { Actor } from '../../approval-flows/services/approval-flow.service.js';
import { notifyRequestCc } from '../../approval-flows/services/request-access.js';
import { cancelLeaveFlowApproval, completeLeaveFlowApprovalByAdministrator, prepareLeaveFlowApproval, startLeaveFlowApproval } from './leave-flow-approval.js';

type LeaveDb = Prisma.TransactionClient;

async function readLeaveFingerprint(db: LeaveDb, employeeId: string): Promise<string> {
  const rows = await db.$queryRaw<Array<{ fingerprint: string }>>`
    SELECT md5(
      COALESCE((SELECT string_agg(concat_ws(':', id, status, leave_type, start_date, end_date, days), ',' ORDER BY id)
        FROM public.leave_requests WHERE employee_id = ${employeeId}::uuid AND deleted_at IS NULL), '')
      || '|' ||
      COALESCE((SELECT string_agg(concat_ws(':', from_year, to_year, carried_days), ',' ORDER BY from_year)
        FROM public.al_carry_forwards WHERE employee_id = ${employeeId}::uuid), '')
    ) AS fingerprint`;
  return rows[0].fingerprint;
}

async function runInOrder(checks: Promise<unknown>[]): Promise<void> {
  const failed = (await Promise.allSettled(checks)).find((result) => result.status === 'rejected');
  if (failed) throw failed.reason;
}

async function assertNoOverlap(db: LeaveDb, employeeId: string, start: Date, end: Date): Promise<void> {
  const [conflict] = await leaveRepository.findOverlapping(employeeId, start, end, db);
  if (!conflict) return;
  throw new ConflictError(
    `This employee already has a pending or approved leave from ${conflict.start_date.toISOString().slice(0, 10)} to ${conflict.end_date.toISOString().slice(0, 10)}`,
  );
}

export type LeaveMutationRow = { id: string; employee_id: string; status: string; reason: string | null; branchId: string | null; reportsTo: string | null; lineManager: string | null; headOfDepartmentId: string | null };

export class LeaveRequestMutationService {
  findEmployee(id: string) {
    return prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true, branch_id: true, reports_to: true, line_manager: true, gender: true, contract_type: true, employment_type: true, employee_level: true, hiring_status: true, status: true } });
  }
  async loadLeaves(ids: string[]): Promise<LeaveMutationRow[]> {
    const rows = await prisma.leave_requests.findMany({ where: { id: { in: ids }, deleted_at: null }, select: { id: true, employee_id: true, status: true, reason: true, start_date: true, end_date: true, employees: { select: { branch_id: true, reports_to: true, line_manager: true, head_of_department_id: true } } } });
    if (rows.length !== new Set(ids).size) throw new NotFoundError('Leave request not found');
    return rows.map(({ employees, ...row }) => ({ ...row, branchId: employees.branch_id, reportsTo: employees.reports_to, lineManager: employees.line_manager, headOfDepartmentId: employees.head_of_department_id }));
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
  fingerprint(employeeId: string) {
    return readLeaveFingerprint(prisma, employeeId);
  }
  async create({ employeeId, leaveType, startDate, endDate, days, reason, status, period, approval, fingerprint }: {
    employeeId: string; leaveType: string; startDate: string; endDate: string; days: number; reason: string; status: string;
    period?: { period: string; start_minute?: number | null; end_minute?: number | null };
    approval: { creatorUserId: string | null; branchId: string | null };
    fingerprint?: string;
  }) {
    const start = new Date(`${startDate}T00:00:00.000Z`);
    const end = new Date(`${endDate}T00:00:00.000Z`);
    const assertAllowed = (db: LeaveDb) => runInOrder([
      assertLeaveYearOpen(db, employeeId, [start, end]),
      assertNoOverlap(db, employeeId, start, end),
      assertLeaveBalanceAllowed(db, { employeeId, leaveTypeInput: leaveType, startDate, endDate, days, reason }),
    ]);
    const checkedFingerprint = fingerprint ?? await readLeaveFingerprint(prisma, employeeId);
    const preparing = status === 'pending'
      ? prepareLeaveFlowApproval(prisma, { employeeId, branchId: approval.branchId, creatorUserId: approval.creatorUserId, days })
      : Promise.resolve(null);
    await runInOrder([assertAllowed(prisma), preparing]);
    const prepared = await preparing;

    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.employees WHERE id = ${employeeId}::uuid FOR UPDATE`;
      if (await readLeaveFingerprint(tx, employeeId) !== checkedFingerprint) await assertAllowed(tx);
      const created = await tx.leave_requests.create({ data: {
        employee_id: employeeId, leave_type: leaveType,
        start_date: start, end_date: end,
        days, reason, status,
        ...period,
      } as any });
      if (prepared) await startLeaveFlowApproval(tx, prepared, created);
      else await notifyRequestCc(tx, 'leave', created.id, approval.branchId, status, approval.creatorUserId ? [approval.creatorUserId] : []);
      return created;
    }, { maxWait: 10_000, timeout: 15_000 });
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
  async decideAsAdministrator(id: string, action: 'approve' | 'reject', actorEmployeeId: string, note: string) {
    const leave = await prisma.leave_requests.findFirst({ where: { id, deleted_at: null }, select: { employee_id: true, start_date: true, end_date: true } });
    if (!leave) throw new NotFoundError('Leave request not found');
    if (leave.employee_id === actorEmployeeId) throw new ForbiddenError('Self-approval is not allowed');
    await assertLeaveYearOpen(prisma, leave.employee_id, [leave.start_date, leave.end_date]);
    const status = action === 'approve' ? 'approved' : 'rejected';
    await prisma.$transaction(async (tx) => {
      const saved = await tx.leave_requests.updateMany({ where: { id, status: { in: ['pending', 'Pending'] }, deleted_at: null }, data: { status } });
      if (!saved.count) throw new ConflictError('Leave request is no longer pending');
      await tx.$executeRaw`
        INSERT INTO public.leave_decision_events (leave_request_id, actor_employee_id, idempotency_key, action, step_id, note)
        VALUES (${id}::uuid, ${actorEmployeeId}::uuid, ${randomUUID()}::uuid, ${action}, 'administrator', ${note})`;
    });
    return { replayed: false, action, status };
  }
  cancel(id: string, currentStatus: string, reason: string | null, actor: Actor, remark: string, administrator?: { name: string }) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.leave_requests.updateMany({ where: { id, status: currentStatus, deleted_at: null }, data: { status: 'cancelled', reason } });
      if (updated.count) await cancelLeaveFlowApproval(tx, id, actor, remark, administrator);
      return updated;
    });
  }
  deleteWithReason(leaves: LeaveMutationRow[], reason: string, actor: { name: string; role: string }) {
    return prisma.$transaction(async (tx) => {
      const deleted = await tx.leave_requests.updateMany({
        where: { OR: leaves.map(({ id, status }) => ({ id, status })), deleted_at: null },
        data: { deleted_at: new Date(), deleted_by: actor.name },
      });
      if (deleted.count !== leaves.length) throw new ConflictError('Some requests were changed by someone else; reload and try again');
      await tx.audit_logs.createMany({
        data: leaves.map((leave) => ({
          module: 'leave', action: 'deleted', entity_type: 'leave_request', entity_id: leave.id, branch_id: leave.branchId,
          actor_name: actor.name, actor_role: actor.role, description: `Deleted leave request: ${reason}`,
          metadata: { reason, status: leave.status, employee_id: leave.employee_id },
        })),
      });
      return deleted;
    }, { maxWait: 10_000, timeout: 15_000 });
  }
}

export const leaveRequestMutationService = new LeaveRequestMutationService();
