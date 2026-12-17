import { AssetRequestStatus } from '../constants/asset-request.enums.js';
import type { Prisma } from '@prisma/client';
import { isChairpersonRole } from './asset-org-scope.js';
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
            row.approval_instance_id ||
            row.id !== record.id ||
            row.branch_id !== branchId ||
            row.employee_id !== record.employee_id ||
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
            where: { id: record.id, branch_id: branchId, value: record.value },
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
    app_roles: { name: string; category: string | null; is_admin: boolean | null; branch_id: string | null } | null;
};

/**
 * Validates an active non-employee approver and builds the approver identity shown in requests.
 */
function approverDetails(
    user: ApproverUser | null,
    assignment: ApproverAssignment | null,
    branchId: string,
    employeeBranches: Map<string, string | null>
) {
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
    const employee = configured
        ? category === 'employee'
        : /employee|staff/i.test(role?.name || '') && !/admin|manager/i.test(role?.name || '');
    if (!role || employee || isChairpersonRole(category || '', role.name))
        throw new ForbiddenError('View-only accounts cannot be asset approvers');
    const globalAdmin = role.is_admin === true && role.branch_id === null;
    if (!globalAdmin && (role.branch_id ?? employeeBranches.get(user.id)) !== branchId)
        throw new ForbiddenError('Approver is outside this business unit');
    return {
        id: user.id,
        name: assignment?.display_name || user.email || user.id,
        email: user.email || assignment?.email || '',
        role: role.name,
    };
}

// A role without a branch needs an unambiguous employee link unless it is a global administrator.
async function fallbackBranches(tx: Prisma.TransactionClient, users: ApproverUser[]) {
    const result = new Map<string, string | null>();
    if (!users.length) return result;
    const employees = await tx.employees.findMany({
        where: {
            deleted_at: null,
            OR: [
                { id: { in: users.map(user => user.id) } },
                { email: { in: users.flatMap(user => user.email ? [user.email] : []), mode: 'insensitive' } },
            ],
        },
        select: { id: true, email: true, branch_id: true },
    });
    const byEmail = new Map<string, string>();
    for (const user of users) if (user.email) byEmail.set(user.email.toLowerCase(), user.id);
    const ids = new Set(users.map(user => user.id));
    for (const employee of employees) {
        const linked = employee.email && byEmail.get(employee.email.toLowerCase());
        for (const id of new Set([employee.id, linked])) {
            if (id && ids.has(id)) result.set(id, result.has(id) ? null : employee.branch_id);
        }
    }
    return result;
}

/**
 * Loads and validates the current account and role for one asset request approver.
 */
export async function activeAssetApprover(tx: Prisma.TransactionClient, userId: string, branchId: string) {
    const user = await tx.users.findUnique({
        where: { id: userId },
        select: { id: true, email: true, deleted_at: true, banned_until: true },
    });
    const assignment = await tx.user_role_assignments.findFirst({
        where: { user_id: userId, deleted_at: null },
        include: { app_roles: true },
        orderBy: { updated_at: 'desc' },
    });
    const role = assignment?.app_roles;
    const branches = await fallbackBranches(tx, user && role && !role.branch_id && !role.is_admin ? [user] : []);
    return approverDetails(user, assignment, branchId, branches);
}

/**
 * Resolve the latest role before filtering candidates by branch.
 */
export async function assetApproverCandidates(tx: Prisma.TransactionClient, branchId: string) {
    const assignments = await tx.user_role_assignments.findMany({
        where: { deleted_at: null, user_id: { not: null } },
        select: {
            user_id: true,
            display_name: true,
            email: true,
            app_roles: { select: { name: true, category: true, is_admin: true, branch_id: true } },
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
    const branches = await fallbackBranches(tx, users.filter(user => {
        const role = latest.get(user.id)?.app_roles;
        return role && !role.branch_id && !role.is_admin;
    }));
    const candidates = [];
    for (const user of users) {
        try {
            candidates.push(approverDetails(user, latest.get(user.id) || null, branchId, branches));
        } catch (error) {
            if (!(error instanceof ForbiddenError || error instanceof ValidationError)) throw error;
        }
    }
    return candidates;
}
