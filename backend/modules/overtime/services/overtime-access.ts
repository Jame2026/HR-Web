import type { Request } from 'express';
import { prisma } from '../../../config/database.js';

type ModuleGrant = { is_admin: boolean | null; allowed_modules: string[] };

export function grantsOvertime(role: ModuleGrant | null | undefined): boolean {
  if (!role) return false;
  return Boolean(role.is_admin) || role.allowed_modules.some((entry) => entry === '*' || entry === 'overtime' || entry.startsWith('overtime:'));
}

/**
 * Whether the role includes Overtime at all. Module access alone cannot answer this: employee roles
 * have self-service modules but no management access to them.
 */
export async function hasOvertimeModule(req: Request): Promise<boolean> {
  const user = req.user!;
  const assignment = await prisma.user_role_assignments.findFirst({
    where: {
      deleted_at: null,
      OR: [{ user_id: user.id }, ...(user.email ? [{ email: { equals: user.email, mode: 'insensitive' as const } }] : [])],
    },
    select: { app_roles: { select: { is_admin: true, allowed_modules: true } } },
    orderBy: { updated_at: 'desc' },
  });
  return grantsOvertime(assignment?.app_roles);
}
