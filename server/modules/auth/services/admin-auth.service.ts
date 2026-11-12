import { manageRole } from './admin-role-assignments.service.js';
import { createPhoneUser } from './admin-phone-accounts.service.js';
import { inviteUser } from './admin-invitations.service.js';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';
import { createSmtpTransporter } from '../../../services/smtp.service.js';
import { sendTelegramNotification } from '../../notifications/index.js';

import { PHONE_EMAIL_DOMAIN, INVITE_TOKEN_TTL_HOURS, MOBILE_BRIDGE_HOST, hashToken, normalizePhone, isPhoneSyntheticEmail, callerRole, isBranchAdminName, assertUserManager, createLocalAccount, issueOneTimeToken, resolveRedirectBase, buildInviteEmail } from './admin-auth-helpers.js';

export class AdminAuthService {
  /**
   * Lists auth accounts with role assignments (ported from list-auth-users).
   */
  async listAuthAccounts(callerUserId: string, callerEmail?: string) {
    const role = await callerRole(callerUserId, callerEmail);
    assertUserManager(role);

    const users = await prisma.users.findMany({
      where: { deleted_at: null },
      select: { id: true, email: true, raw_user_meta_data: true, created_at: true, email_confirmed_at: true, confirmed_at: true },
      orderBy: { created_at: 'desc' },
    });

    const allAssignments = await prisma.user_role_assignments.findMany({
      include: { app_roles: { select: { id: true, name: true, color: true } } },
      orderBy: { created_at: 'desc' },
    });

    const mappedUsers = users.map((u) => {
      const meta = (u.raw_user_meta_data as Record<string, any>) || {};
      const isInvitePending = Boolean(meta.invite_pending);
      return {
        id: u.id,
        email: u.email,
        display_name: meta.display_name || meta.full_name || null,
        created_at: u.created_at,
        email_confirmed_at: isInvitePending ? null : u.email_confirmed_at,
        confirmed_at: isInvitePending ? null : u.confirmed_at,
        invite_pending: isInvitePending,
      };
    });

    const deletedEmails = new Set(
      allAssignments.filter((a) => a.deleted_at).map((a) => a.email?.toLowerCase().trim()).filter(Boolean)
    );
    const deletedUserIds = new Set(
      allAssignments.filter((a) => a.deleted_at).map((a) => a.user_id).filter(Boolean)
    );
    const allAssignedEmails = new Set(allAssignments.map((a) => a.email?.toLowerCase().trim()).filter(Boolean));

    const orphaned = users
      .filter((u) => u.email && !allAssignedEmails.has(u.email.toLowerCase().trim()))
      .map((u) => u.id);

    return {
      users: mappedUsers,
      assignments: allAssignments.filter((a) => !a.deleted_at),
      deleted_assignments: allAssignments.filter((a) => a.deleted_at),
      orphaned_auth_user_ids: orphaned,
      deleted_emails: Array.from(deletedEmails),
      deleted_user_ids: Array.from(deletedUserIds),
    };
  }

  /**
   * Invites an email account (ported from invite-user): creates the local
   * account, links the role assignment, emails a one-time setup link.
   */
  inviteUser = inviteUser;

  createPhoneUser = createPhoneUser;

  manageRole = manageRole;

  async getMyRole(userId: string, email?: string) {
    const assignment = await prisma.user_role_assignments.findFirst({
      where: {
        OR: [
          { user_id: userId },
          ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : []),
        ],
      },
      include: { app_roles: true },
      orderBy: { user_id: 'desc' },
    });
    return { assignment };
  }
}

export const adminAuthService = new AdminAuthService();
