import type { Request } from 'express';
import { prisma } from '../../../config/database.js';
import { ForbiddenError, UnauthorizedError } from '../../../utils/http-error.js';
import { isBranchAdmin, type GrantRole } from '../../auth/policies/role-grant-policy.js';

/** Who may change employee records: the "Edit employee records" switch, admins and company admins. */
export function canEditEmployeeRecords(role: GrantRole | null | undefined): boolean {
  if (!role) return false;
  return Boolean(role.is_admin || role.allowed_modules.includes('*') || role.employees_manage || isBranchAdmin(role));
}

/** The Employees module lets a role read records; writing them also needs this check. */
export async function assertCanEditEmployeeRecords(req: Request) {
  if (!req.user?.id) throw new UnauthorizedError();
  const assignment = await prisma.user_role_assignments.findFirst({
    where: {
      deleted_at: null,
      OR: [{ user_id: req.user.id }, ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])],
    },
    select: { app_roles: { select: { name: true, branch_id: true, is_admin: true, allowed_modules: true, employees_manage: true } } },
    orderBy: { updated_at: 'desc' },
  });
  if (!canEditEmployeeRecords(assignment?.app_roles)) throw new ForbiddenError('You do not have permission to edit employee records');
}
