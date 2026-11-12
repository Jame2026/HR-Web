import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';
import { createSmtpTransporter } from '../../../services/smtp.service.js';
import { sendTelegramNotification } from '../../notifications/index.js';

import { INVITE_TOKEN_TTL_HOURS, MOBILE_BRIDGE_HOST, callerRole, assertUserManager, createLocalAccount, issueOneTimeToken, resolveRedirectBase, buildInviteEmail } from './admin-auth-helpers.js';

export async function inviteUser(callerUserId: string, callerEmail: string | undefined, input: {
    email: string;
    displayName?: string | null;
    roleId?: string | number | null;
    redirectTo?: string;
  }) {
    const role = await callerRole(callerUserId, callerEmail);
    assertUserManager(role);

    const email = input.email.trim().toLowerCase();
    if (!email) throw new AppError('Email is required', 400);
    const roleId = input.roleId != null && input.roleId !== '' ? Number(input.roleId) : null;

    const existing = await prisma.user_role_assignments.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });

    let userId: string;
    const existingAccount = existing?.user_id
      ? await prisma.users.findUnique({ where: { id: existing.user_id } })
      : await prisma.users.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, deleted_at: null } });

    const isConfirmed = Boolean(existingAccount?.email_confirmed_at ?? existingAccount?.confirmed_at);
    if (existingAccount && isConfirmed && !(existingAccount.raw_user_meta_data as any)?.invite_pending) {
      throw new AppError('User already has an active account', 400);
    }

    if (existingAccount) {
      userId = existingAccount.id;
      if (input.displayName || roleId != null) {
        await prisma.user_role_assignments.updateMany({
          where: { email: { equals: email, mode: 'insensitive' } },
          data: {
            display_name: input.displayName ?? undefined,
            role_id: roleId,
          },
        });
      }
    } else {
      if (existing) {
        await prisma.user_role_assignments.update({
          where: { id: existing.id },
          data: { display_name: input.displayName || null, role_id: roleId },
        });
      } else {
        await prisma.user_role_assignments.create({
          data: { email, display_name: input.displayName || null, role_id: roleId },
        });
      }

      userId = await createLocalAccount({
        email,
        confirmed: false,
        metadata: { display_name: input.displayName || email.split('@')[0], invite_pending: true },
      });
      await prisma.user_role_assignments.updateMany({
        where: { email: { equals: email, mode: 'insensitive' } },
        data: { user_id: userId },
      });
    }

    const base = resolveRedirectBase(input.redirectTo);
    const token = await issueOneTimeToken(userId, 'invite', INVITE_TOKEN_TTL_HOURS * 60 * 60 * 1000);
    const webLink = `${base}?token=${token}`;
    const mobileBridgeUrl = `http://${MOBILE_BRIDGE_HOST}/open-app?token=${token}`;

    const resolvedName = input.displayName || (existingAccount?.raw_user_meta_data as any)?.display_name || email.split('@')[0];

    let emailSent = false;
    let emailError: string | null = null;
    try {
      const { transporter, from } = await createSmtpTransporter();
      await transporter.sendMail({
        from,
        to: email,
        subject: existingAccount ? 'Your HR System invitation — new setup link' : "You're invited to HR System — Set up your account (link valid 24 hrs)",
        html: buildInviteEmail(resolvedName, webLink, mobileBridgeUrl),
      });
      emailSent = true;
    } catch (err: any) {
      logger.error('[AdminAuth] Invite email failed:', err?.message || err);
      emailError = err?.message || String(err);
    }

    if (!emailSent) {
      throw new AppError(
        `User was created but the invitation email failed to send${emailError ? ` — ${emailError}` : ''}`,
        500
      );
    }

    return { success: true, message: existingAccount ? 'Invitation resent successfully' : 'Invitation sent successfully', user: { id: userId, email } };
  }

  /**
   * Creates (or updates) a phone-number account with a synthetic email
   * (ported from create-phone-user).
   */
