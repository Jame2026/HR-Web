import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';
import { createSmtpTransporter } from '../../../services/smtp.service.js';
import { sendTelegramNotification } from '../../notifications/index.js';

import { callerRole, assertUserManager } from './admin-auth-helpers.js';

export async function manageRole(callerUserId: string, callerEmail: string | undefined, input: {
    action: string;
    assignmentId?: number | string | null;
    roleId?: number | string | null;
    email?: string | null;
    displayName?: string | null;
  }) {
    const role = await callerRole(callerUserId, callerEmail);
    assertUserManager(role);

    if (input.action === 'list_deleted_users') {
      const users = await prisma.user_role_assignments.findMany({
        where: { deleted_at: { not: null } },
        include: { app_roles: { select: { id: true, name: true, color: true } } },
        orderBy: { deleted_at: 'desc' },
      });
      return { users };
    }

    const assignmentId = input.assignmentId != null && Number(input.assignmentId) > 0 ? Number(input.assignmentId) : null;

    if (input.action === 'update_role') {
      const roleId = input.roleId != null && input.roleId !== '' ? Number(input.roleId) : null;
      if (roleId == null || Number.isNaN(roleId)) throw new AppError('Valid role_id is required', 400);

      if (assignmentId) {
        const updated = await prisma.user_role_assignments.updateMany({
          where: { id: assignmentId },
          data: { role_id: roleId },
        });
        if (updated.count === 0) throw new AppError('Assignment not found', 404);
        return { success: true };
      }
      if (input.email) {
        const normalizedEmail = input.email.trim().toLowerCase();
        const existing = await prisma.user_role_assignments.findFirst({
          where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        });
        if (existing) {
          await prisma.user_role_assignments.update({
            where: { id: existing.id },
            // Granting a role to a removed assignment restores it (the old client write did the same).
            data: { role_id: roleId, display_name: input.displayName ?? existing.display_name, deleted_at: null, deleted_by: null },
          });
        } else {
          await prisma.user_role_assignments.create({
            data: { email: normalizedEmail, display_name: input.displayName || null, role_id: roleId },
          });
        }
        return { success: true };
      }
      throw new AppError('Valid assignment_id or email is required', 400);
    }

    if (input.action === 'delete_assignment') {
      const data = { deleted_at: new Date(), deleted_by: callerEmail || callerUserId, role_id: null };
      if (assignmentId) {
        await prisma.user_role_assignments.updateMany({ where: { id: assignmentId }, data });
        return { success: true };
      }
      if (input.email) {
        const normalizedEmail = input.email.trim().toLowerCase();
        const existing = await prisma.user_role_assignments.findFirst({
          where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        });
        if (existing) {
          await prisma.user_role_assignments.update({ where: { id: existing.id }, data });
        } else {
          await prisma.user_role_assignments.create({
            data: { email: normalizedEmail, display_name: input.displayName || null, ...data },
          });
        }
        return { success: true };
      }
      throw new AppError('Valid assignment_id or email is required', 400);
    }

    if (input.action === 'restore_assignment') {
      if (!assignmentId) throw new AppError('Valid assignment_id is required', 400);
      await prisma.user_role_assignments.updateMany({
        where: { id: assignmentId },
        data: { deleted_at: null, deleted_by: null },
      });
      return { success: true };
    }

    if (input.action === 'delete_user_forever') {
      if (!assignmentId) throw new AppError('Valid assignment_id is required', 400);
      const assignment = await prisma.user_role_assignments.findUnique({ where: { id: assignmentId } });
      if (!assignment) throw new AppError('Assignment not found', 404);
      if (assignment.user_id) {
        await prisma.users.delete({ where: { id: assignment.user_id } }).catch((err: any) => {
          logger.warn('[AdminAuth] Failed to delete auth account:', err?.message || err);
        });
      }
      await prisma.user_role_assignments.delete({ where: { id: assignmentId } });
      return { success: true };
    }

    throw new AppError('Unknown action', 400);
  }

  /**
   * Returns the caller's own role assignment (ported from get-my-role).
   */
