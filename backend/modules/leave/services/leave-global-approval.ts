import { randomUUID } from 'node:crypto';
import type { Prisma, approval_instances } from '@prisma/client';
import { ConflictError } from '../../../utils/http-error.js';
import type { Actor, ApprovalResult } from '../../approval-flows/services/approval-flow.service.js';
import { assertLeaveYearOpen } from './annual-leave-year-lock.js';

type Tx = Prisma.TransactionClient;

/** Applies an approval result to the leave request: final status, decision event and audit entry. */
export async function applyLeaveApproval(
  tx: Tx, instance: approval_instances, result: ApprovalResult, actor: Actor, remark: string, actorName: string,
) {
  const where = { id: instance.request_id, status: 'pending', deleted_at: null };
  const leave = await tx.leave_requests.findFirst({ where });
  if (!leave) throw new ConflictError('Leave request is no longer pending');
  await assertLeaveYearOpen(tx, leave.employee_id, [leave.start_date, leave.end_date]);

  if (result.status !== 'pending') {
    const saved = await tx.leave_requests.updateMany({
      where,
      data: {
        status: result.status,
        ...(result.status === 'cancelled' && remark && { reason: [leave.reason, `[Cancelled by employee: ${remark}]`].filter(Boolean).join('\n\n') }),
      },
    });
    if (!saved.count) throw new ConflictError('Leave request changed. Refresh and try again.');
  }
  if (actor.employeeId && result.status !== 'cancelled') {
    const action = result.status === 'pending' ? 'endorse' : result.status === 'approved' ? 'approve' : 'reject';
    await tx.$executeRaw`INSERT INTO public.leave_decision_events (leave_request_id, actor_employee_id, idempotency_key, action, step_id, note)
      VALUES (${leave.id}::uuid, ${actor.employeeId}::uuid, ${randomUUID()}::uuid, ${action}, ${`global:${result.step}`}, ${remark})`;
  }
  await tx.audit_logs.create({ data: {
    module: 'leave', entity_type: 'leave_request', entity_id: leave.id, actor_name: actorName,
    action: result.status === 'pending' ? 'updated' : result.status,
    description: `Approval flow step ${result.step}: ${result.status}`, branch_id: instance.branch_id,
  } });
}
