import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';
import { sendTelegramNotification } from '../../../services/telegram.service.js';
import { createSmtpTransporter } from '../../../services/smtp.service.js';
import { checkRateLimit } from '../../../utils/rate-limit-db.js';
import { tokenService } from './token.service.js';

const PHONE_EMAIL_DOMAIN = '@phone.hrmsystem.local';
const RESET_TOKEN_TTL_MINUTES = 60;

export interface PublicResetRequestInput {
  identifier: string;
  companyHp?: string;
  honeypot?: string;
  website?: string;
  ip?: string;
}

function normalizePhone(phone: string): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('855') && digits.length >= 11) {
    digits = '0' + digits.slice(3);
  }
  return digits;
}

function isPhoneInput(val: string): boolean {
  const digits = (val || '').replace(/\D/g, '');
  return !val.includes('@') && digits.length >= 8;
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export class PasswordResetService {
  /**
   * Public password reset request (ported from the request-password-reset edge
   * function). Creates an audit row, notifies admins, and returns the request ID
   * the UI can poll for approval status.
   */
  async requestReset(input: PublicResetRequestInput) {
    if (input.companyHp || input.honeypot || input.website) {
      throw new AppError('Invalid submission', 400);
    }

    const rawInput = (input.identifier || '').trim();
    if (!rawInput || typeof rawInput !== 'string') {
      throw new AppError('Phone number or email is required', 400);
    }
    if (rawInput.length > 100) {
      throw new AppError('Invalid identifier length', 400);
    }

    const isPhone = isPhoneInput(rawInput);
    const normalizedEmail = isPhone
      ? `${normalizePhone(rawInput)}${PHONE_EMAIL_DOMAIN}`
      : rawInput.toLowerCase().trim();

    const ip = input.ip || 'unknown-ip';
    const ipLimit = await checkRateLimit(`pwd-reset:ip:${ip}`, 5, 900);
    if (!ipLimit.allowed) {
      throw new AppError(
        `Too many requests. Please wait ${Math.ceil(ipLimit.retryAfterSeconds / 60)} minute(s) before trying again.`,
        429
      );
    }
    const accountLimit = await checkRateLimit(`pwd-reset:account:${normalizedEmail}`, 3, 900);
    if (!accountLimit.allowed) {
      throw new AppError(
        `Too many password reset requests for this account. Please wait ${Math.ceil(accountLimit.retryAfterSeconds / 60)} minute(s) before trying again.`,
        429
      );
    }

    const assignment = await prisma.user_role_assignments.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' }, deleted_at: null },
    });
    if (!assignment?.user_id) {
      // Do not reveal account existence
      return {
        success: true,
        message: 'If an account exists with this email, password reset instructions have been generated.',
        requestId: null,
      };
    }

    const existingPending = await prisma.password_reset_requests.findFirst({
      where: {
        email: { equals: normalizedEmail, mode: 'insensitive' },
        status: 'pending',
        deleted_at: null,
      },
    });

    let resetReq = existingPending;
    if (!resetReq) {
      resetReq = await prisma.password_reset_requests.create({
        data: {
          email: normalizedEmail,
          user_id: assignment.user_id,
          status: 'pending',
          admin_note: 'Requested via web app',
        },
      });
    }

    try {
      await prisma.notifications.create({
        data: {
          title: 'Password reset requested',
          message: `${normalizedEmail} requested a password reset`,
          type: 'warning',
          source: 'password_reset',
          entity_id: resetReq.id,
        },
      });
    } catch (err: any) {
      logger.warn('[PasswordReset] Failed to create admin notification:', err?.message || err);
    }

    try {
      await sendTelegramNotification(
        [
          '🔐 <b>Password Reset Requested</b>',
          '',
          `📧 <b>Email:</b> ${normalizedEmail}`,
          `🕒 <b>Time:</b> ${new Date().toISOString()}`,
          `🆔 <b>Request ID:</b> <code>${resetReq.id}</code>`,
        ].join('\n')
      );
    } catch (err: any) {
      logger.warn('[PasswordReset] Telegram alert failed:', err?.message || err);
    }

    return {
      success: true,
      message: 'If an account exists with this email, password reset instructions have been generated.',
      requestId: resetReq.id,
    };
  }

  /**
   * Live status polling for the forgot-password page (replaces the edge
   * function's check_status action).
   */
  async checkStatus(requestId: string) {
    const row = await prisma.password_reset_requests.findUnique({
      where: { id: requestId },
      select: { status: true, admin_note: true, acted_at: true },
    });
    if (!row) return { status: 'not_found' };
    return {
      status: row.status,
      resetLink: row.status === 'approved' ? row.admin_note : null,
      actedAt: row.acted_at,
    };
  }

  private async assertCanApprove(adminUserId: string) {
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { user_id: adminUserId, deleted_at: null },
      include: { app_roles: true },
    });
    const role = assignment?.app_roles;
    const canApprove =
      role?.is_admin ||
      role?.allowed_modules?.includes('*') ||
      role?.allowed_modules?.includes('settings') ||
      role?.allowed_modules?.includes('admin');
    if (!canApprove) {
      throw new AppError('Not authorized to approve password resets', 403);
    }
  }

  async approve(requestId: string, adminUserId: string, redirectTo?: string, note?: string) {
    await this.assertCanApprove(adminUserId);

    const resetRequest = await prisma.password_reset_requests.findFirst({
      where: { id: requestId, status: 'pending', deleted_at: null },
    });
    if (!resetRequest) {
      throw new AppError('Request is no longer pending', 400);
    }

    const defaultAppUrl = (env.FRONTEND_URL || 'http://localhost:3002').replace(/\/$/, '');
    const defaultRedirectUrl = `${defaultAppUrl}/reset-password`;
    const resolvedRedirectTo =
      !redirectTo || redirectTo.includes('localhost') || redirectTo.includes('127.0.0.1') || redirectTo.includes('supabase.co')
        ? defaultRedirectUrl
        : redirectTo;
    const cleanBase = resolvedRedirectTo.split('?')[0].replace(/\/$/, '');

    const resetToken = crypto.randomBytes(32).toString('base64url');
    const safeDirectResetLink = `${cleanBase}?token=${resetToken}`;

    await prisma.password_reset_requests.update({
      where: { id: requestId },
      data: {
        status: 'approved',
        acted_at: new Date(),
        acted_by: adminUserId,
        admin_note: safeDirectResetLink,
        reset_link_sent_at: new Date(),
        reset_token_hash: hashToken(resetToken),
        reset_token_expires_at: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000),
      },
    });

    await prisma.notifications.updateMany({
      where: { source: 'password_reset', entity_id: requestId, is_read: false },
      data: { is_read: true },
    });

    const isPhoneAccount = resetRequest.email.endsWith(PHONE_EMAIL_DOMAIN);
    let emailSent = false;
    if (!isPhoneAccount) {
      try {
        const { transporter, from } = await createSmtpTransporter();
        await transporter.sendMail({
          from,
          to: resetRequest.email,
          subject: 'Password Reset Approved',
          html: this.buildApprovalEmail(safeDirectResetLink),
        });
        emailSent = true;
      } catch (err: any) {
        logger.warn('[PasswordReset] Failed to send approval email:', err?.message || err);
      }
    }

    return { success: true, resetLink: safeDirectResetLink, emailSent };
  }

  async reject(requestId: string, adminUserId: string, note?: string) {
    await this.assertCanApprove(adminUserId);

    await prisma.password_reset_requests.updateMany({
      where: { id: requestId, status: 'pending' },
      data: {
        status: 'rejected',
        acted_at: new Date(),
        acted_by: adminUserId,
        admin_note: note || 'Declined by administrator',
      },
    });
    await prisma.notifications.updateMany({
      where: { source: 'password_reset', entity_id: requestId, is_read: false },
      data: { is_read: true },
    });
    return { success: true };
  }

  /**
   * Returns the account email bound to a one-time reset/invite token without
   * consuming it. Used by the reset-password page to prefill the form.
   */
  async previewToken(token: string) {
    const tokenHash = hashToken(token);
    const resetRequest = await prisma.password_reset_requests.findFirst({
      where: { reset_token_hash: tokenHash, deleted_at: null },
      select: { email: true, status: true, reset_token_expires_at: true },
    });
    if (resetRequest) {
      const expired = !resetRequest.reset_token_expires_at || resetRequest.reset_token_expires_at <= new Date();
      if (resetRequest.status === 'approved' && !expired) {
        return { email: resetRequest.email };
      }
      return null;
    }
    const authToken = await prisma.auth_tokens.findUnique({
      where: { token_hash: tokenHash },
      select: { user_id: true, expires_at: true, used_at: true },
    });
    if (!authToken || authToken.used_at || authToken.expires_at <= new Date()) return null;
    const account = await prisma.users.findUnique({ where: { id: authToken.user_id }, select: { email: true } });
    return account?.email ? { email: account.email } : null;
  }

  /**
   * Consumes a one-time reset token (or, for rollout compatibility, a pending
   * request ID) and sets the new password on the local account store.
   */
  async resetWithToken(token: string, newPassword: string) {
    const tokenHash = hashToken(token);

    let resetRequest = await prisma.password_reset_requests.findFirst({
      where: { reset_token_hash: tokenHash, deleted_at: null },
    });

    const now = new Date();
    if (resetRequest) {
      if (resetRequest.status !== 'approved' || !resetRequest.reset_token_expires_at || resetRequest.reset_token_expires_at <= now) {
        throw new AppError('Invalid or expired password reset token', 400);
      }
    } else {
      // Invite tokens live in auth_tokens; recovery tokens may also be issued there
      const authToken = await prisma.auth_tokens.findUnique({ where: { token_hash: tokenHash } });
      if (authToken && !authToken.used_at && authToken.expires_at > now) {
        const account = await prisma.users.findUnique({ where: { id: authToken.user_id } });
        if (!account) throw new AppError('Account not found', 400);

        const newHash = await bcrypt.hash(newPassword, 10);
        await prisma.users.update({
          where: { id: account.id },
          data: {
            encrypted_password: newHash,
            email_confirmed_at: account.email_confirmed_at ?? now,
            raw_user_meta_data: {
              ...((account.raw_user_meta_data as any) || {}),
              invite_pending: false,
              account_activated: true,
              invite_completed_at: now.toISOString(),
            },
            recovery_token: '',
            recovery_sent_at: null,
          },
        });
        await prisma.auth_tokens.update({ where: { id: authToken.id }, data: { used_at: now } });
        await tokenService.revokeAllUserSessions(account.id);
        return {
          success: true,
          message: 'Password has been set successfully. You may now sign in with your new password.',
        };
      }

      // Backward compatibility: token is a pending request ID (pre-migration behavior)
      resetRequest = await prisma.password_reset_requests.findFirst({
        where: { id: token, status: 'pending', deleted_at: null },
      });
      if (!resetRequest) {
        throw new AppError('Invalid or expired password reset token', 400);
      }
    }

    const account = resetRequest.user_id
      ? await prisma.users.findUnique({ where: { id: resetRequest.user_id } })
      : await prisma.users.findFirst({
          where: { email: { equals: resetRequest.email, mode: 'insensitive' }, deleted_at: null },
        });
    if (!account) {
      throw new AppError('Account not found', 400);
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await prisma.users.update({
      where: { id: account.id },
      data: {
        encrypted_password: newHash,
        email_confirmed_at: account.email_confirmed_at ?? now,
        recovery_token: '',
        recovery_sent_at: null,
      },
    });

    await prisma.password_reset_requests.update({
      where: { id: resetRequest.id },
      data: {
        status: 'completed',
        acted_at: now,
        admin_note: 'Password updated successfully',
        reset_token_hash: null,
        reset_token_expires_at: null,
      },
    });

    await tokenService.revokeAllUserSessions(account.id);

    return {
      success: true,
      message: 'Password has been reset successfully. You may now sign in with your new password.',
    };
  }

  private buildApprovalEmail(resetLink: string): string {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%); padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
    <h1 style="color: white; margin: 0; font-size: 22px;">Password Reset Approved</h1>
  </div>
  <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 12px 12px; border: 1px solid #e2e8f0; border-top: none;">
    <p style="font-size: 16px; margin-top: 0;">Hello,</p>
    <p style="font-size: 15px; color: #475569;">An administrator has approved your request to reset your HR System password. Click the button below to set a new password:</p>
    <div style="text-align: center; margin: 30px 0;">
      <a href="${resetLink}" style="display:inline-block;background:#253C7D;color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:700;font-size:16px;">Set New Password</a>
    </div>
    <p style="font-size: 13px; color: #94a3b8;">If the button does not work, copy and paste this link into your browser:<br><a href="${resetLink}" style="color: #253C7D; word-break: break-all;">${resetLink}</a></p>
    <p style="font-size: 13px; color: #94a3b8;">This link expires in ${RESET_TOKEN_TTL_MINUTES} minutes. If you did not request a reset, please ignore this email.</p>
  </div>
</body>
</html>`;
  }
}

export const passwordResetService = new PasswordResetService();
