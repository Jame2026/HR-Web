import { AssetRequestStatus } from '../constants/asset-request.enums.js';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { AssetWorkflowRequest } from '../controllers/it-asset-requests.controller.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

/**
 * Settings are the sole rule editor; preserve requests that already received a response.
 */
export async function syncPendingAssetApprovalRules(
    tx: Prisma.TransactionClient,
    branchId: string,
    mode: 'AND' | 'OR',
    actor: { id: string; name: string }
) {
    const records = await tx.it_asset_requests.findMany({ where: { branch_id: branchId } });
    for (const record of records) {
        const row = JSON.parse(record.value) as AssetWorkflowRequest;
        if (
            !row.kind ||
            ![AssetRequestStatus.PendingBU, AssetRequestStatus.PendingEither].includes(row.status) ||
            (row.approval_mode || 'AND') === mode ||
            row.history.some((event) => /^(bu|finance)_(approve|reject)$/.test(event.action))
        )
            continue;
        const remark = `${
            row.approval_mode || 'AND'
        } → ${mode}. Updated from business unit approval settings.`;
        const updated: AssetWorkflowRequest = {
            ...row,
            approval_mode: mode,
            status: mode === 'OR' ? AssetRequestStatus.PendingEither : AssetRequestStatus.PendingBU,
            revision: randomUUID(),
            history: [
                ...row.history,
                {
                    action: 'update_approval_rule',
                    actor_id: actor.id,
                    actor_name: actor.name,
                    at: new Date().toISOString(),
                    remark,
                },
            ],
        };
        const saved = await tx.it_asset_requests.updateMany({
            where: { id: row.id, value: record.value },
            data: { value: JSON.stringify(updated) },
        });
        if (saved.count !== 1)
            throw new ConflictError('Request changed. Reload approval settings before saving');
        const recipients = [row.created_by, row.bu_user_id, ...(mode === 'OR' ? [row.finance_user_id] : [])];
        for (const userId of new Set(recipients))
            await tx.notifications.create({
                data: {
                    title: 'Asset request: Approval rule updated',
                    message: `${row.asset_name || row.category_name}: ${remark}`,
                    type: 'info',
                    source: 'system',
                    entity_id: row.id,
                    recipient_user_id: userId,
                    branch_id: branchId,
                },
            });
    }
}

type ApproverUser = { id: string; email: string | null; deleted_at: Date | null; banned_until: Date | null };
type ApproverAssignment = {
    display_name: string | null;
    email: string;
    app_roles: { name: string; category: string | null; is_admin: boolean | null } | null;
};

/**
 * Validates an active non-employee approver and builds the approver identity shown in requests.
 */
function approverDetails(user: ApproverUser | null, assignment: ApproverAssignment | null) {
    if (!user || user.deleted_at || (user.banned_until && user.banned_until > new Date()))
        throw new ValidationError('Approvers must have active user accounts');
    const role = assignment?.app_roles;
    const category = role?.category
        ?.trim()
        .toLowerCase()
        .replace(/[\s-]+/g, '_');
    const configured = ['super_admin', 'admin', 'chairperson', 'line_manager', 'employee'].includes(
        category || ''
    );
    const employee =
        !(role?.is_admin || role?.name === 'Super Admin') &&
        (configured
            ? category === 'employee'
            : /employee|staff/i.test(role?.name || '') && !/admin|manager/i.test(role?.name || ''));
    if (!role || employee)
        throw new ForbiddenError('Employee accounts are view-only and cannot be asset approvers');
    return {
        id: user.id,
        name: assignment?.display_name || user.email || user.id,
        email: user.email || assignment?.email || '',
        role: role.name,
    };
}

/**
 * Loads and validates the current account and role for one asset request approver.
 */
export async function activeAssetApprover(tx: Prisma.TransactionClient, userId: string) {
    const user = await tx.users.findUnique({
        where: { id: userId },
        select: { id: true, email: true, deleted_at: true, banned_until: true },
    });
    const assignment = await tx.user_role_assignments.findFirst({
        where: { user_id: userId, deleted_at: null },
        include: { app_roles: true },
        orderBy: { updated_at: 'desc' },
    });
    return approverDetails(user, assignment);
}

/**
 * Load candidates with two bulk reads, rather than two queries per account.
 */
export async function assetApproverCandidates(tx: Prisma.TransactionClient) {
    const assignments = await tx.user_role_assignments.findMany({
        where: { deleted_at: null, user_id: { not: null } },
        select: {
            user_id: true,
            display_name: true,
            email: true,
            app_roles: { select: { name: true, category: true, is_admin: true } },
        },
        orderBy: { updated_at: 'desc' },
    });
    const latest = new Map<string, (typeof assignments)[number]>();
    for (const assignment of assignments)
        if (assignment.user_id && !latest.has(assignment.user_id)) latest.set(assignment.user_id, assignment);
    if (!latest.size) return [];
    const users = await tx.users.findMany({
        where: { id: { in: [...latest.keys()] } },
        select: { id: true, email: true, deleted_at: true, banned_until: true },
    });
    const candidates = [];
    for (const user of users) {
        try {
            candidates.push(approverDetails(user, latest.get(user.id) || null));
        } catch (error) {
            if (!(error instanceof ForbiddenError || error instanceof ValidationError)) throw error;
        }
    }
    return candidates;
}
