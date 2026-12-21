import { randomUUID } from 'node:crypto';
import type { Prisma, approval_instances } from '@prisma/client';
import { ConflictError, ForbiddenError } from '../../../../utils/http-error.js';
import { getApprovalDecisionRole, readApprovalState, type Actor, type ApprovalResult } from '../../../approval-flows/services/approval-flow.service.js';
import { findPendingApprovalStage } from '../../../approval-flows/policies/approval-policy.js';
import { AssetRequestAction, AssetRequestStatus } from '../constants/asset-request.enums.js';
import type { AssetWorkflowRequest } from '../controllers/it-asset-requests.controller.js';

/** Approval module code for an asset request kind. */
export function assetApprovalModule(kind: 'purchase' | 'repair') {
    return kind === 'repair' ? 'asset_repair' : 'asset_purchase';
}

/** Status each action leads to for this actor on a global-flow asset request; empty when it isn't their turn. */
export function assetApprovalTransitions(
    instance: Parameters<typeof readApprovalState>[0] & Pick<approval_instances, 'module' | 'employee_id'>, actor: Actor
): Partial<Record<AssetRequestAction, AssetRequestStatus>> {
    const { snapshot, decisions, stage } = readApprovalState(instance);
    if (!stage || getApprovalDecisionRole(instance, snapshot, stage, actor) !== 'step') return {};
    const stillPending = findPendingApprovalStage(snapshot, [...decisions, { step: stage.number, action: 'approve', userId: actor.userId }]);
    return {
        [AssetRequestAction.Approve]: stillPending ? AssetRequestStatus.PendingApproval : AssetRequestStatus.Approved,
        [AssetRequestAction.Reject]: AssetRequestStatus.Rejected,
    };
}

export function matchesAssetApproval(
    row: AssetWorkflowRequest,
    instance: Pick<approval_instances, 'id' | 'module' | 'request_id' | 'branch_id' | 'employee_id'>
) {
    return row.approval_instance_id === instance.id && row.id === instance.request_id &&
        row.branch_id === instance.branch_id && row.employee_id === instance.employee_id &&
        assetApprovalModule(row.kind) === instance.module;
}

/** Applies an approval result to the asset request: new status, revision and history entry, saved only if nobody changed it meanwhile. */
export async function applyAssetApproval(
    tx: Prisma.TransactionClient, instance: approval_instances, result: ApprovalResult,
    actor: Actor, action: 'approve' | 'reject' | 'cancel', remark: string, actorName: string
) {
    const record = await tx.it_asset_requests.findUnique({ where: { id: instance.request_id } });
    if (!record) throw new ConflictError('Asset request is no longer pending approval');
    const row = JSON.parse(record.value) as AssetWorkflowRequest;
    if (record.id !== row.id || record.branch_id !== row.branch_id || record.employee_id !== row.employee_id ||
        !matchesAssetApproval(row, instance) || row.status !== AssetRequestStatus.PendingApproval) {
        throw new ConflictError('Asset request is no longer pending approval');
    }
    if (action !== 'cancel' && row.created_by === actor.userId)
        throw new ForbiddenError('Self-approval is not allowed');
    const statuses = {
        pending: AssetRequestStatus.PendingApproval, approved: AssetRequestStatus.Approved,
        rejected: AssetRequestStatus.Rejected, cancelled: AssetRequestStatus.Cancelled,
    } as const;
    const status = statuses[result.status];
    const updated: AssetWorkflowRequest = {
        ...row, status, revision: randomUUID(),
        history: [...row.history, {
            action: result.status === 'pending' ? 'endorse' : action,
            actor_id: actor.userId, actor_name: actorName, at: result.at.toISOString(), remark,
        }],
    };
    const saved = await tx.it_asset_requests.updateMany({
        where: { id: row.id, value: record.value },
        data: { value: JSON.stringify(updated) },
    });
    if (!saved.count) throw new ConflictError('Asset request changed. Refresh and try again.');
    return updated;
}
