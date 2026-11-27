import type { Prisma } from '@prisma/client';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

type ApproverUser = { id: string; email: string | null; deleted_at: Date | null; banned_until: Date | null };
type ApproverAssignment = { display_name: string | null; email: string; app_roles: { name: string; category: string | null; is_admin: boolean | null } | null };

function approverDetails(user: ApproverUser | null, assignment: ApproverAssignment | null) {
  if (!user || user.deleted_at || user.banned_until && user.banned_until > new Date()) throw new ValidationError('Approvers must have active user accounts');
  const role = assignment?.app_roles;
  const category = role?.category?.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const configured = ['super_admin', 'admin', 'chairperson', 'line_manager', 'employee'].includes(category || '');
  const employee = !(role?.is_admin || role?.name === 'Super Admin') && (configured ? category === 'employee' : /employee|staff/i.test(role?.name || '') && !/admin|manager/i.test(role?.name || ''));
  if (!role || employee) throw new ForbiddenError('Employee accounts are view-only and cannot be asset approvers');
  return { id: user.id, name: assignment?.display_name || user.email || user.id, email: user.email || assignment?.email || '', role: role.name };
}

export async function activeAssetApprover(tx: Prisma.TransactionClient, userId: string) {
  const user = await tx.users.findUnique({ where: { id: userId }, select: { id: true, email: true, deleted_at: true, banned_until: true } });
  const assignment = await tx.user_role_assignments.findFirst({ where: { user_id: userId, deleted_at: null }, include: { app_roles: true }, orderBy: { updated_at: 'desc' } });
  return approverDetails(user, assignment);
}

/** Load candidates with two bulk reads, rather than two queries per account. */
export async function assetApproverCandidates(tx: Prisma.TransactionClient) {
  const assignments = await tx.user_role_assignments.findMany({
    where: { deleted_at: null, user_id: { not: null } },
    select: { user_id: true, display_name: true, email: true, app_roles: { select: { name: true, category: true, is_admin: true } } },
    orderBy: { updated_at: 'desc' },
  });
  const latest = new Map<string, typeof assignments[number]>();
  for (const assignment of assignments) if (assignment.user_id && !latest.has(assignment.user_id)) latest.set(assignment.user_id, assignment);
  if (!latest.size) return [];
  const users = await tx.users.findMany({ where: { id: { in: [...latest.keys()] } }, select: { id: true, email: true, deleted_at: true, banned_until: true } });
  const candidates = [];
  for (const user of users) {
    try { candidates.push(approverDetails(user, latest.get(user.id) || null)); }
    catch (error) { if (!(error instanceof ForbiddenError || error instanceof ValidationError)) throw error; }
  }
  return candidates;
}
