import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { requireModuleAccess } from '../../middleware/guards/module-access.middleware.js';
import { cacheService } from '../../services/cache.service.js';
import { ForbiddenError, ValidationError } from '../../utils/http-error.js';
import { routeParam } from '../../utils/route-param.js';

/** Organization-wide reference data requires a role without a branch restriction. */
export async function requireCompanyOrganizationAccess(req: Request): Promise<void> {
  await requireModuleAccess(req, 'branches');

  const assignment = await prisma.user_role_assignments.findFirst({
    where: {
      deleted_at: null,
      OR: [
        { user_id: req.user!.id },
        ...(req.user?.email
          ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }]
          : []),
      ],
    },
    select: {
      app_roles: {
        select: { branch_id: true, is_admin: true, allowed_modules: true },
      },
    },
    orderBy: { updated_at: 'desc' },
  });

  const role = assignment?.app_roles;
  const canManageOrganization = role && !role.branch_id && (
    role.is_admin || role.allowed_modules.includes('*') || role.allowed_modules.includes('branches')
  );

  if (!canManageOrganization) {
    throw new ForbiddenError('Company-wide organization access is required');
  }
}

export function parseOrganizationId(value: unknown): string {
  const id = routeParam(value);
  if (!z.string().uuid().safeParse(id).success) {
    throw new ValidationError('Invalid record ID');
  }
  return id;
}

type OrganizationReference =
  | 'positions'
  | 'departments'
  | 'divisions'
  | 'employee-types'
  | 'employee-levels'
  | 'contract-types';

export function invalidateOrganizationReference(resource: OrganizationReference): void {
  cacheService.invalidatePrefix(`ref:${resource}`);
  cacheService.invalidatePrefix('http:');
}

interface OrganizationAuditEntry {
  action: 'created' | 'updated' | 'deleted';
  entityType: 'position' | 'department' | 'division' | 'employee_type' | 'employee_level' | 'contract_type';
  entityId: string;
  description: string;
}

/** Call inside the mutation's transaction so a failed audit rolls back the write. */
export async function writeOrganizationAudit(
  tx: Prisma.TransactionClient,
  req: Request,
  entry: OrganizationAuditEntry,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      module: 'branches',
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId,
      actor_name: req.user?.email || req.user!.id,
      actor_role: req.user?.role || 'Staff',
      description: entry.description,
    },
  });
}
