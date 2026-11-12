import type { Request } from 'express';
import { prisma } from '../../config/database.js';
import { ForbiddenError, UnauthorizedError } from '../../utils/http-error.js';
import { canAccessRecord, resolveModuleAccess, type ModuleAccess } from '../../services/module-access-policy.js';

export type { ModuleAccess };

/** Resolve the caller's access to a module from their most recent role assignment. */
export async function getModuleAccess(req: Request, module: string): Promise<ModuleAccess> {
  if (!req.user?.id) throw new UnauthorizedError();
  const assignment = await prisma.user_role_assignments.findFirst({
    where: {
      deleted_at: null,
      OR: [
        { user_id: req.user.id },
        ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : []),
      ],
    },
    select: { app_roles: { select: { branch_id: true, is_admin: true, allowed_modules: true } } },
    orderBy: { updated_at: 'desc' },
  });
  return resolveModuleAccess(assignment?.app_roles, module, { employeeId: req.user.employeeId, branchId: req.user.branchId });
}

export async function requireModuleAccess(req: Request, module: string): Promise<ModuleAccess> {
  const access = await getModuleAccess(req, module);
  if (!access.hasModule) throw new ForbiddenError(`Access to ${module} is not permitted`);
  return access;
}

export function assertRecordAccess(access: ModuleAccess, target: { employeeId?: string | null; branchId?: string | null }, opts?: { allowOwn?: boolean }): void {
  if (!canAccessRecord(access, target, opts)) throw new ForbiddenError('Access to this record is not permitted');
}

/**
 * Prisma `where` fragment on an employee relation: global → no filter; module + branch → that branch;
 * otherwise only the caller's own employee row. Never returns an unrestricted filter for non-module users.
 */
export function employeeScopeWhere(access: ModuleAccess): Record<string, unknown> {
  if (access.global) return {};
  if (access.hasModule && !access.branchId) return {};
  if (access.hasModule && access.branchId) {
    return access.employeeId ? { OR: [{ branch_id: access.branchId }, { id: access.employeeId }] } : { branch_id: access.branchId };
  }
  return { id: access.employeeId || '00000000-0000-0000-0000-000000000000' };
}
