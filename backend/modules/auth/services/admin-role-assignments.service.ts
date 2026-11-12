import { prisma } from '../../../config/database.js';
import { AppError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';

import { callerRole, assertUserManager } from './admin-auth-helpers.js';

type ManageRoleInput = {
  action: string;
  assignmentId?: number | string | null;
  roleId?: number | string | null;
  email?: string | null;
  displayName?: string | null;
};

type ManageRoleContext = {
  input: ManageRoleInput;
  assignmentId: number | null;
  actor: string; // callerEmail || callerUserId
};

const SUCCESS = { success: true } as const;
const ID_OR_EMAIL_REQUIRED = 'Valid assignment_id or email is required';

// ---------- parsing / lookup helpers ----------

function parseAssignmentId(value: number | string | null | undefined): number | null {
  if (value == null) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function parseRequiredRoleId(value: number | string | null | undefined): number {
  const roleId = value != null && value !== '' ? Number(value) : null;
  if (roleId == null || !Number.isSafeInteger(roleId) || roleId <= 0) throw new AppError('Valid role_id is required', 400);
  return roleId;
}

function requireAssignmentId(ctx: ManageRoleContext): number {
  if (!ctx.assignmentId) throw new AppError('Valid assignment_id is required', 400);
  return ctx.assignmentId;
}

function requireEmail(input: ManageRoleInput): string {
  if (!input.email) throw new AppError(ID_OR_EMAIL_REQUIRED, 400);
  const email = input.email.trim().toLowerCase();
  if (!email) throw new AppError(ID_OR_EMAIL_REQUIRED, 400);
  return email;
}

function findAssignmentByEmail(email: string) {
  return prisma.user_role_assignments.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
  });
}

// ---------- list_deleted_users ----------

async function listDeletedUsers() {
  const users = await prisma.user_role_assignments.findMany({
    where: { deleted_at: { not: null } },
    include: { app_roles: { select: { id: true, name: true, color: true } } },
    orderBy: { deleted_at: 'desc' },
  });
  return { users };
}

// ---------- update_role ----------

async function updateRoleById(assignmentId: number, roleId: number) {
  const updated = await prisma.user_role_assignments.updateMany({
    where: { id: assignmentId },
    data: { role_id: roleId },
  });
  if (updated.count === 0) throw new AppError('Assignment not found', 404);
}

async function grantRoleByEmail(email: string, roleId: number, displayName: string | null | undefined) {
  const existing = await findAssignmentByEmail(email);
  if (!existing) {
    await prisma.user_role_assignments.create({
      data: { email, display_name: displayName || null, role_id: roleId },
    });
    return;
  }
  await prisma.user_role_assignments.update({
    where: { id: existing.id },
    // Granting a role to a removed assignment restores it (the old client write did the same).
    data: { role_id: roleId, display_name: displayName ?? existing.display_name, deleted_at: null, deleted_by: null },
  });
}

async function updateRole({ input, assignmentId }: ManageRoleContext) {
  const roleId = parseRequiredRoleId(input.roleId);
  if (assignmentId) {
    await updateRoleById(assignmentId, roleId);
    return SUCCESS;
  }
  await grantRoleByEmail(requireEmail(input), roleId, input.displayName);
  return SUCCESS;
}

// ---------- delete_assignment ----------

async function softDeleteByEmail(email: string, displayName: string | null | undefined, data: SoftDeleteData) {
  const existing = await findAssignmentByEmail(email);
  if (!existing) {
    await prisma.user_role_assignments.create({
      data: { email, display_name: displayName || null, ...data },
    });
    return;
  }
  await prisma.user_role_assignments.update({ where: { id: existing.id }, data });
}

type SoftDeleteData = { deleted_at: Date; deleted_by: string; role_id: null };

async function deleteAssignment({ input, assignmentId, actor }: ManageRoleContext) {
  const data: SoftDeleteData = { deleted_at: new Date(), deleted_by: actor, role_id: null };
  if (assignmentId) {
    await prisma.user_role_assignments.updateMany({ where: { id: assignmentId }, data });
    return SUCCESS;
  }
  await softDeleteByEmail(requireEmail(input), input.displayName, data);
  return SUCCESS;
}

// ---------- restore_assignment ----------

async function restoreAssignment(ctx: ManageRoleContext) {
  const assignmentId = requireAssignmentId(ctx);
  await prisma.user_role_assignments.updateMany({
    where: { id: assignmentId },
    data: { deleted_at: null, deleted_by: null },
  });
  return SUCCESS;
}

// ---------- delete_user_forever ----------

async function deleteAuthAccount(userId: string) {
  try {
    await prisma.users.delete({ where: { id: userId } });
  } catch (err: any) {
    logger.warn('[AdminAuth] Failed to delete auth account:', err?.message || err);
  }
}

async function deleteUserForever(ctx: ManageRoleContext) {
  const assignmentId = requireAssignmentId(ctx);
  const assignment = await prisma.user_role_assignments.findUnique({ where: { id: assignmentId } });
  if (!assignment) throw new AppError('Assignment not found', 404);
  if (assignment.user_id) await deleteAuthAccount(assignment.user_id);
  await prisma.user_role_assignments.delete({ where: { id: assignmentId } });
  return SUCCESS;
}

// ---------- dispatch ----------

// A Map (not a plain object) so inputs like "constructor" can never match a handler.
const ACTION_HANDLERS = new Map<string, (ctx: ManageRoleContext) => Promise<unknown>>([
  ['list_deleted_users', () => listDeletedUsers()],
  ['update_role', updateRole],
  ['delete_assignment', deleteAssignment],
  ['restore_assignment', restoreAssignment],
  ['delete_user_forever', deleteUserForever],
]);

export async function manageRole(callerUserId: string, callerEmail: string | undefined, input: ManageRoleInput) {
  assertUserManager(await callerRole(callerUserId, callerEmail));

  const handler = ACTION_HANDLERS.get(input.action);
  if (!handler) throw new AppError('Unknown action', 400);

  return handler({
    input,
    assignmentId: parseAssignmentId(input.assignmentId),
    actor: callerEmail || callerUserId,
  });
}
