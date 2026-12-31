import type { approval_instances } from '@prisma/client';
import { ConflictError } from '../../../utils/http-error.js';
import { syncTimeRequestAttendance } from '../../time-requests/services/time-request-attendance.js';
import { applyLeaveApproval } from '../../leave/services/leave-global-approval.js';
import { applyAssetApproval } from '../../it-management/assets/services/asset-global-approval.js';
import { applyMissionApproval } from '../../missions/missions/services/mission-global-approval.js';
import { applyHiringApproval } from '../../recruitment/services/hiring-approval.js';
import { applyOfferApproval } from '../../recruitment/services/offer-approval.js';
import { moduleSchema } from '../policies/approval-policy.js';
import { recordApprovalDecision, type AdministratorOverride, type ApprovalResult } from './approval-decision.js';
import type { Actor, Tx } from '../types/approval-flow.types.js';

type Action = 'approve' | 'reject' | 'cancel';

export async function applyApprovalDecisionToModule(
  tx: Tx, instance: approval_instances, actor: Actor, action: Action, remark: string, actorName: string, cancelMode: 'requester' | 'reviewerVoid' = 'requester',
  administrator?: AdministratorOverride,
) {
  const module = moduleSchema.parse(instance.module);
  const result = await recordApprovalDecision(tx, instance, actor, action, remark, cancelMode, administrator);
  const decision = action === 'cancel' && cancelMode === 'reviewerVoid' ? 'void' : action;
  if (module === 'overtime') {
    await applyOvertimeDecision(tx, instance, result, actor, decision, remark, actorName);
    return result;
  }
  if (module === 'leave') {
    await applyLeaveApproval(tx, instance, result, actor, remark, actorName);
    return result;
  }
  if (module === 'hiring_request') {
    await applyHiringApproval(tx, instance, result, actor, remark, actorName);
    return result;
  }
  if (module === 'offer_letter') {
    await applyOfferApproval(tx, instance, result, actor, remark, actorName);
    return result;
  }
  if (module === 'mission') {
    await applyMissionApproval(tx, instance.request_id, result, actor, remark, decision === 'void');
    return result;
  }
  if (module === 'asset_purchase' || module === 'asset_repair') {
    await applyAssetApproval(tx, instance, result, actor, action, remark, actorName);
    return result;
  }
  return applyTimeRequestDecision(tx, instance, result, actor, action, decision === 'void', remark, actorName);
}

async function applyTimeRequestDecision(
  tx: Tx, instance: approval_instances, result: ApprovalResult, actor: Actor,
  action: Action, voided: boolean, remark: string, actorName: string,
) {
  const id = instance.request_id;
  const { at } = result;
  const status = voided ? 'voided' : result.status;
  const current = await tx.time_requests.findUnique({ where: { id }, select: { deleted_at: true } });
  if (current?.deleted_at) throw new ConflictError('This time request was deleted. Restore it from the Recycle Bin to decide it.');
  const row = await tx.time_requests.findFirst({ where: { id, status: 'pending', deleted_at: null } });
  if (!row) throw new ConflictError('Time Request is no longer pending');
  if (status !== 'pending') {
    const saved = await tx.time_requests.updateMany({ where: { id, status: 'pending', deleted_at: null }, data: {
      status, updated_at: at,
      ...(action !== 'cancel' && { approved_by: actor.employeeId, approved_at: at }),
      ...(status === 'rejected' && { rejection_reason: remark }),
    } });
    if (!saved.count) throw new ConflictError('Time Request changed. Refresh and try again.');
    if (status === 'approved') await syncTimeRequestAttendance(tx, row, actorName);
  }
  await tx.audit_logs.create({ data: {
    module: 'attendance', action: 'updated', entity_type: 'time_request', entity_id: id,
    actor_name: actorName, description: `Approval flow: ${status === 'voided' ? 'void' : action}${result.byCc ? ' by CC (final decision)' : ''} (step ${result.step}, status ${status})`,
    branch_id: instance.branch_id,
  } });
  return result;
}

async function applyOvertimeDecision(
  tx: Tx, instance: approval_instances, result: ApprovalResult, actor: Actor,
  action: Action | 'void', remark: string, actorName: string,
) {
  if (!instance.employee_id) throw new ConflictError('Overtime employee is missing');
  const status = action === 'void' ? 'voided' : result.status;
  const { at } = result;
  const saved = await tx.overtime_records.updateMany({
    where: { id: instance.request_id, employee_id: instance.employee_id, status: 'pending', deleted_at: null },
    data: {
      status, updated_at: at,
      approved_by: status === 'approved' ? actor.employeeId : null,
      approved_at: status === 'approved' ? at : null,
      rejection_reason: status === 'rejected' || status === 'voided' ? remark : null,
    },
  });
  if (!saved.count) throw new ConflictError('Overtime request is no longer pending');
  await tx.audit_logs.create({ data: {
    module: 'attendance', action: 'updated', entity_type: 'overtime_records',
    entity_id: instance.request_id, branch_id: instance.branch_id, actor_name: actorName,
    description: `Overtime approval step ${result.step}: ${action} (${status})`,
  } });
}
