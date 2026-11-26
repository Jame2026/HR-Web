import type { Prisma } from '@prisma/client';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

export async function activeAssetApprover(tx: Prisma.TransactionClient, userId: string) {
  const user = await tx.users.findUnique({ where: { id: userId }, select: { id: true, email: true, deleted_at: true, banned_until: true } });
  if (!user || user.deleted_at || user.banned_until && user.banned_until > new Date()) throw new ValidationError('Approvers must have active user accounts');
  const assignment = await tx.user_role_assignments.findFirst({ where: { user_id: userId, deleted_at: null }, include: { app_roles: true }, orderBy: { updated_at: 'desc' } });
  const role = assignment?.app_roles;
  const category = role?.category?.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const configured = ['super_admin', 'admin', 'chairperson', 'line_manager', 'employee'].includes(category || '');
  const employee = !(role?.is_admin || role?.name === 'Super Admin') && (configured ? category === 'employee' : /employee|staff/i.test(role?.name || '') && !/admin|manager/i.test(role?.name || ''));
  if (!role || employee) throw new ForbiddenError('Employee accounts are view-only and cannot be asset approvers');
  return { id: user.id, name: assignment?.display_name || user.email || user.id, email: user.email || assignment?.email || '', role: role.name };
}
