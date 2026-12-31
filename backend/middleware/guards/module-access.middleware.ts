import { resolveRequestAccess, type RequestModule } from '../../services/request-access-policy.js';
import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../shared/middleware/auth.middleware.js';
import { prisma } from '../../config/database.js';
import { ForbiddenError, UnauthorizedError } from '../../utils/http-error.js';
import { canAccessRecord, resolveModuleAccess, type ModuleAccess } from '../../services/module-access-policy.js';

export type { ModuleAccess };

/** Resolve the caller's access to a module from their most recent role assignment. */
export async function getModuleAccess(req: Request, module: string): Promise<ModuleAccess> {
  return getModuleAccessForUser(req.user, module);
}

export async function getModuleAccessForUser(user: AuthenticatedUser | undefined, module: string, db: Pick<Prisma.TransactionClient, 'user_role_assignments'> = prisma): Promise<ModuleAccess> {
  if (!user?.id) throw new UnauthorizedError();
  const role = await loadModuleRole(user, db);
  return resolveModuleAccess(role, module, user);
}

export async function getRequestAccess(req: Request, module: RequestModule) {
  const user = req.user;
  if (!user?.id) throw new UnauthorizedError();
  const role = await loadModuleRole(user, prisma);
  return resolveRequestAccess(role, module, user);
}

async function loadModuleRole(user: AuthenticatedUser, db: Pick<Prisma.TransactionClient, 'user_role_assignments'>) {
  const assignment = await db.user_role_assignments.findFirst({
    where: {
      deleted_at: null,
      OR: [
        { user_id: user.id },
        ...(user.email ? [{ email: { equals: user.email, mode: 'insensitive' as const } }] : []),
      ],
    },
    select: { app_roles: { select: { branch_id: true, is_admin: true, allowed_modules: true, category: true, name: true, payroll_view_all_employees: true } } },
    orderBy: { updated_at: 'desc' },
  });
  return assignment?.app_roles;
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
