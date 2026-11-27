import type { Request } from 'express';
import { prisma } from '../../../../config/database.js';
import { resolveModuleAccess } from '../../../../services/module-access-policy.js';
import { ForbiddenError, UnauthorizedError } from '../../../../utils/http-error.js';

/** Employee roles use the personal asset reader, even if a legacy role grants the IT module. */
export async function getAssetAccess(req: Request) {
    if (!req.user?.id) throw new UnauthorizedError();
    const assignment = await prisma.user_role_assignments.findFirst({
        where: {
            deleted_at: null,
            OR: [
                { user_id: req.user.id },
                ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : []),
            ],
        },
        select: {
            app_roles: {
                select: { name: true, category: true, branch_id: true, is_admin: true, allowed_modules: true },
            },
        },
        orderBy: { updated_at: 'desc' },
    });
    const role = assignment?.app_roles;
    const category = role?.category
        ?.trim()
        .toLowerCase()
        .replace(/[\s-]+/g, '_');
    const name = role?.name || req.user.role || '';
    const configured = ['super_admin', 'admin', 'chairperson', 'line_manager', 'employee'].includes(category || '');
    const employee =
        !(role?.is_admin || role?.name === 'Super Admin') &&
        (configured ? category === 'employee' : /employee|staff/i.test(name) && !/admin|manager/i.test(name));
    const access = resolveModuleAccess(role, 'it-management', {
        employeeId: req.user.employeeId,
        branchId: req.user.branchId,
    });
    return { ...access, employeeOnly: employee, roleName: name, isAdmin: !!role?.is_admin || name === 'Super Admin' };
}

export async function requireAssetManagement(req: Request) {
    const access = await getAssetAccess(req);
    if (access.employeeOnly || !access.hasModule)
        throw new ForbiddenError('Asset management access is required; employee assets are view only');
    return access;
}
