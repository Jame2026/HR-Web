import bcrypt from 'bcryptjs';
import { prisma } from '../../../config/database.js';
import { UnauthorizedError } from '../../../utils/http-error.js';
import type { ChangePasswordDTO } from '../validators/auth.validator.js';

  /**
   * Change password for logged-in user. Verifies the current password against
   * the local account store and revokes every other active session.
   */
export async function changePassword(userId: string, dto: ChangePasswordDTO, currentSessionId?: string) {
    // (uses module-level prisma)
    const account = await prisma.users.findUnique({ where: { id: userId } });
    if (!account?.encrypted_password) {
      throw new UnauthorizedError('Account not found');
    }

    const currentValid = await bcrypt.compare(dto.currentPassword, account.encrypted_password);
    if (!currentValid) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    const newHash = await bcrypt.hash(dto.newPassword, 10);
    await prisma.$transaction(async (tx) => {
      await tx.users.update({
        where: { id: userId },
        data: {
          encrypted_password: newHash,
          recovery_token: '',
          recovery_sent_at: null,
        },
      });
      await tx.user_sessions.updateMany({
        where: { user_id: userId, revoked_at: null, ...(currentSessionId ? { id: { not: currentSessionId } } : {}) },
        data: { revoked_at: new Date() },
      });
    });

    return {
      success: true,
      message: 'Password updated successfully.',
    };
  }

  /**
   * Self-service password set for a logged-in user (replaces the external auth provider's
   * auth.updateUser({ password })). Revokes every other active session.
   */
export async function setPassword(userId: string, newPassword: string, currentSessionId?: string) {
    const account = await prisma.users.findUnique({ where: { id: userId } });
    if (!account) throw new UnauthorizedError('Account not found');

    const newHash = await bcrypt.hash(newPassword, 10);
    await prisma.$transaction(async (tx) => {
      await tx.users.update({
        where: { id: userId },
        data: {
          encrypted_password: newHash,
          email_confirmed_at: account.email_confirmed_at ?? new Date(),
          recovery_token: '',
          recovery_sent_at: null,
        },
      });
      await tx.user_sessions.updateMany({
        where: { user_id: userId, revoked_at: null, ...(currentSessionId ? { id: { not: currentSessionId } } : {}) },
        data: { revoked_at: new Date() },
      });
    });

    return { success: true, message: 'Password updated successfully.' };
  }

  /**
   * Merge profile metadata into the account's raw_user_meta_data (replaces the
   * profile metadata update behavior).
   */
export async function updateProfileMetadata(userId: string, updates: Record<string, unknown>) {
    return prisma.$transaction(async (tx) => {
      const account = await tx.users.findUnique({ where: { id: userId } });
      if (!account) throw new UnauthorizedError('Account not found');

      const current = (account.raw_user_meta_data as Record<string, unknown>) || {};
      const next = { ...current, ...updates };
      await tx.users.update({
        where: { id: userId },
        data: { raw_user_meta_data: next as any },
      });
      return { id: userId, user_metadata: next };
    });
  }
