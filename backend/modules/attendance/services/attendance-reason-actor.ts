import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import {
  DEFAULT_REASON_POLICY, reasonPolicyFor, type ReasonPolicy, type ReasonPolicyRole,
} from './attendance-reason-policy.js';
import { isUuid } from './schedule-template-conflicts.js';

export interface ReasonPolicyActor {
  userId?: string | null;
  email?: string | null;
  isGlobalAdmin?: boolean;
}

const roleSelect = { attendance_late_reason: true, attendance_early_reason: true } as const;

export async function reasonPolicyForActor(
  actor: ReasonPolicyActor | null | undefined,
  db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<ReasonPolicy> {
  if (!actor) return DEFAULT_REASON_POLICY;
  if (actor.isGlobalAdmin) return DEFAULT_REASON_POLICY;

  const identity: Prisma.user_role_assignmentsWhereInput[] = [];
  if (isUuid(actor.userId)) identity.push({ user_id: actor.userId });
  const email = actor.email?.trim();
  if (email) identity.push({ email: { equals: email, mode: 'insensitive' } });
  if (identity.length === 0) return DEFAULT_REASON_POLICY;

  try {
    const assignment = await db.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: identity },
      select: { app_roles: { select: roleSelect } },
      orderBy: { updated_at: 'desc' },
    });
    return reasonPolicyFor(assignment?.app_roles as ReasonPolicyRole | null);
  } catch {
    return DEFAULT_REASON_POLICY;
  }
}
