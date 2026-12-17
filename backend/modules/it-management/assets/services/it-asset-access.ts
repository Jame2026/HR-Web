import type { Request } from 'express';
import { prisma } from '../../../../config/database.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { resolveRequestAccess } from '../../../../services/request-access-policy.js';
import { ForbiddenError, UnauthorizedError } from '../../../../utils/http-error.js';
import {
    canAccessAssetInOrg,
    canAccessEmployeeInOrg,
    type ScopedEmployeeLike,
    isChairpersonRole,
    isLineManagerOrHeadRole,
    resolveEmployeeOrgScope,
    UNRESTRICTED_ORG_SCOPE,
} from './asset-org-scope.js';

/**
 * Employee roles use the personal asset reader, even if a legacy role grants the IT module.
 */
export async function getAssetAccess(
    req: Request,
    client: Pick<typeof prisma, 'user_role_assignments' | 'employees' | 'departments' | 'divisions'> = prisma
) {
    if (!req.user?.id) throw new UnauthorizedError();
    const assignment = await client.user_role_assignments.findFirst({
        where: {
            deleted_at: null,
            OR: [
                { user_id: req.user.id },
                ...(req.user.email
                    ? [{ user_id: null, email: { equals: req.user.email, mode: 'insensitive' as const } }]
                    : []),
            ],
        },
        select: {
            app_roles: {
                select: {
                    name: true,
                    category: true,
                    branch_id: true,
                    is_admin: true,
                    allowed_modules: true,
                },
            },
        },
        orderBy: { updated_at: 'desc' },
    });
    const role = assignment?.app_roles;
    const category =
        role?.category
            ?.trim()
            .toLowerCase()
            .replace(/[\s-]+/g, '_') || '';
    const name = role?.name || req.user.role || '';
    const access = resolveRequestAccess(role, 'it-management', req.user);
    const { isSuperAdmin } = access;
    const isAdmin = role?.is_admin === true;
    const isChairperson = !isSuperAdmin && isChairpersonRole(category, name);
    const configured = ['super_admin', 'admin', 'chairperson', 'line_manager', 'employee'].includes(category);
    const employee =
        !isSuperAdmin &&
        (configured ? category === 'employee' : /employee|staff/i.test(name) && !/admin|manager/i.test(name));
    const scopedByOrg = !isAdmin && !isChairperson && !employee && isLineManagerOrHeadRole(category, name);
    const orgScope = scopedByOrg
        ? await resolveEmployeeOrgScope(client, req.user.employeeId, name)
        : UNRESTRICTED_ORG_SCOPE(req.user.employeeId ?? null);
    const canManageSettings =
        isAdmin && access.hasModule && !employee && !isChairperson && !scopedByOrg;
    return {
        ...access,
        employeeAccess: resolveRequestAccess(role, 'employees', req.user),
        employeeOnly: employee,
        // Explicit reviewer assignment can authorize Finance without granting inventory access.
        canActOnAssetRequest: !!role && !employee && !isChairperson,
        roleName: name,
        isAdmin,
        isChairperson,
        scopedByOrg,
        canManageSettings,
        orgScope,
    };
}

/**
 * Requires Asset management read access and excludes employee-only inventory browsing.
 */
export async function requireAssetRead(req: Request) {
    const access = await getAssetAccess(req);
    if (access.employeeOnly || !access.hasModule)
        throw new ForbiddenError('Asset management access is required; employee assets are view only');
    return access;
}

/**
 * Requires Asset write access and rejects chairperson view-only roles.
 */
export async function requireAssetManagement(req: Request) {
    const access = await requireAssetRead(req);
    if (access.isChairperson) throw new ForbiddenError('Chairperson asset access is view only');
    return access;
}

/**
 * Requires permission to configure Asset settings after checking management access.
 */
export async function requireAssetSettingsWrite(req: Request, branchId?: string | null) {
    const access = await requireAssetManagement(req);
    if (!access.canManageSettings) throw new ForbiddenError('Only administrators can modify asset settings');
    if (!access.isSuperAdmin && (!branchId || branchId !== access.branchId)) {
        throw new ForbiddenError('Your administrator role does not cover these asset settings');
    }
    return access;
}

export type AssetAccess = Awaited<ReturnType<typeof getAssetAccess>>;

export function assertInventoryAccess(
    access: AssetAccess,
    asset: { branch_id: string | null; employee_id: string | null; employees?: ScopedEmployeeLike | null }
) {
    if (!canAccessRecord(access, { branchId: asset.branch_id }, { allowOwn: false }) ||
        !canAccessAssetInOrg(access.orgScope, asset)) {
        throw new ForbiddenError();
    }
}

export function assertAssetRecipient(access: AssetAccess, employee: ScopedEmployeeLike & { branch_id: string | null }) {
    if (!canAccessRecord(access, { branchId: employee.branch_id }, { allowOwn: false }) ||
        !canAccessEmployeeInOrg(access.orgScope, employee)) {
        throw new ForbiddenError();
    }
}
