import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../utils/http-error.js';
import { findRequestApproval, type Actor } from '../../approval-flows/services/approval-flow.service.js';
import { notifyRequestCc } from '../../approval-flows/services/request-access.js';
import { applyApprovalDecisionToModule } from '../../approval-flows/services/approval-module-actions.js';
import { canUserViewApproval } from '../../approval-flows/services/approval-review.service.js';

export function isLineSupervisor(employee: { reports_to: string | null; line_manager: string | null }, id?: string | null) {
  return Boolean(id && (employee.reports_to || employee.line_manager) === id);
}

interface VoidInput {
  id: string;
  actor: Actor;
  actorName: string;
  employeeScope: Prisma.employeesWhereInput;
  remark: string;
  version?: number;
}

export async function voidOvertime({ id, actor, actorName, employeeScope, remark, version }: VoidInput) {
  const employeeId = actor.employeeId;
  if (!employeeId) throw new ForbiddenError('An employee account is required');
  await prisma.$transaction(async tx => {
    const record = await tx.overtime_records.findFirst({
      where: { id, deleted_at: null, employees_overtime_records_employee_idToemployees: employeeScope },
      select: {
        employee_id: true, branch_id: true, status: true,
        employees_overtime_records_employee_idToemployees: { select: { reports_to: true, line_manager: true } },
      },
    });
    if (!record) throw new NotFoundError('Overtime request not found');
    if (record.employee_id === employeeId) throw new ForbiddenError('You cannot void your own overtime request');
    if (record.status !== 'pending') throw new ConflictError('Overtime request is no longer pending');
    const flow = await findRequestApproval(tx, 'overtime', id);
    if (flow) {
      if (!canUserViewApproval(flow, actor.userId)) throw new ForbiddenError('Only the assigned reviewer can void this request');
      if (flow.version !== version) throw new ConflictError('The approval changed. Refresh and try again.');
      await applyApprovalDecisionToModule(tx, flow, actor, 'cancel', remark, actorName, 'reviewerVoid');
      return;
    }
    if (version !== undefined) throw new ConflictError('The approval changed. Refresh and try again.');
    if (!isLineSupervisor(record.employees_overtime_records_employee_idToemployees, employeeId)) {
      throw new ForbiddenError('Only the line supervisor can void this request');
    }
    const active = await tx.employees.findFirst({ where: { id: employeeId, deleted_at: null, status: 'active' }, select: { id: true } });
    if (!active) throw new ForbiddenError('An active employee account is required');
    const saved = await tx.overtime_records.updateMany({
      where: { id, employee_id: record.employee_id, status: 'pending', deleted_at: null },
      data: { status: 'voided', rejection_reason: remark, approved_at: null, approved_by: null, updated_at: new Date() },
    });
    if (!saved.count) throw new ConflictError('Overtime request was already decided or deleted');
    await notifyRequestCc(tx, 'overtime', id, record.branch_id, 'voided', [actor.userId]);
    await tx.audit_logs.create({ data: {
      module: 'attendance', action: 'updated', entity_type: 'overtime_records',
      entity_id: id, branch_id: record.branch_id, actor_name: actorName, description: 'Voided pending overtime request',
    } });
  }, { maxWait: 2000, timeout: 5000 });
}
