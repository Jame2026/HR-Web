import type { Request } from 'express';
import { prisma } from '../../../../config/database.js';
import { resolveModuleAccess } from '../../../../services/module-access-policy.js';
import { ForbiddenError, UnauthorizedError } from '../../../../utils/http-error.js';
import {
    isChairpersonRole,
    isLineManagerOrHeadRole,
    resolveEmployeeOrgScope,
    UNRESTRICTED_ORG_SCOPE,
} from './asset-org-scope.js';

/**
 * Employee roles use the personal asset reader, even if a legacy role grants the IT module.
 */
export async function getAssetAccess(req: Request) {
    if (!req.user?.id) throw new UnauthorizedError();
    const assignment = await prisma.user_role_assignments.findFirst({
        where: {
            deleted_at: null,
            OR: [
                { user_id: req.user.id },
                ...(req.user.email
                    ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }]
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
    const isAdmin = Boolean(
        role?.is_admin || category === 'super_admin' || /^super\s*admin$/i.test(name.trim())
    );
    const isSuperAdmin = Boolean(
        category === 'super_admin' ||
            /^super\s*admin$/i.test(name.trim()) ||
            (role?.is_admin && !role.branch_id)
    );
    const isChairperson = !isSuperAdmin && isChairpersonRole(category, name);
    const configured = ['super_admin', 'admin', 'chairperson', 'line_manager', 'employee'].includes(category);
    const employee =
        !isSuperAdmin &&
        (configured ? category === 'employee' : /employee|staff/i.test(name) && !/admin|manager/i.test(name));
    const scopedByOrg = !isAdmin && !isChairperson && !employee && isLineManagerOrHeadRole(category, name);
    const access = resolveModuleAccess(role ? { ...role, is_admin: isAdmin } : role, 'it-management', {
        employeeId: req.user.employeeId,
        branchId: req.user.branchId,
    });
    const orgScope = scopedByOrg
        ? await resolveEmployeeOrgScope(prisma, req.user.employeeId, name)
        : UNRESTRICTED_ORG_SCOPE(req.user.employeeId ?? null);
    const canManageSettings =
        !employee && !isChairperson && !scopedByOrg && (isSuperAdmin || access.hasModule);
    return {
        ...access,
        employeeOnly: employee,
        roleName: name,
        isAdmin,
        isSuperAdmin,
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
export async function requireAssetSettingsWrite(req: Request) {
    const access = await requireAssetManagement(req);
    if (!access.canManageSettings) throw new ForbiddenError('Only administrators can modify asset settings');
    return access;
}
