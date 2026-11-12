import crypto from 'node:crypto';
import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';
import { sendTelegramNotification } from '../../notifications/index.js';
import { createSmtpTransporter } from '../../../services/smtp.service.js';
import { checkRateLimit } from '../../../utils/rate-limit-db.js';
import { hashToken, previewToken, resetWithToken } from './password-reset-token.js';
import { buildApprovalEmail, RESET_TOKEN_TTL_MINUTES } from './password-reset-email.js';

const PHONE_EMAIL_DOMAIN = '@phone.hrmsystem.local';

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
      !redirectTo || redirectTo.includes('localhost') || redirectTo.includes('127.0.0.1')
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
          html: buildApprovalEmail(safeDirectResetLink),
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

  previewToken = previewToken;
  resetWithToken = resetWithToken;

}

export const passwordResetService = new PasswordResetService();
