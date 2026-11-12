import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../config/database.js';
import { AppError } from '../../../utils/http-error.js';
import { tokenService } from './token.service.js';

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

  /**
   * Returns the account email bound to a one-time reset/invite token without
   * consuming it. Used by the reset-password page to prefill the form.
   */
export async function previewToken(token: string) {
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
export async function resetWithToken(token: string, newPassword: string) {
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

