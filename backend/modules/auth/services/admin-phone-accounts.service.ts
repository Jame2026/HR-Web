import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';
import { createSmtpTransporter } from '../../../services/smtp.service.js';
import { sendTelegramNotification } from '../../notifications/index.js';

import { PHONE_EMAIL_DOMAIN, INVITE_TOKEN_TTL_HOURS, normalizePhone, isPhoneSyntheticEmail, callerRole, assertUserManager, createLocalAccount, issueOneTimeToken, resolveRedirectBase } from './admin-auth-helpers.js';

export async function createPhoneUser(callerUserId: string, callerEmail: string | undefined, input: {
    employeeId?: string;
    phone: string;
    password?: string;
    displayName?: string;
    roleId?: string | number | null;
    sendInvite?: boolean;
    redirectTo?: string;
  }) {
    const role = await callerRole(callerUserId, callerEmail);
    assertUserManager(role);

    const cleanDigits = normalizePhone(input.phone || '');
    if (cleanDigits.length < 6) {
      throw new AppError('Please enter a valid phone number (minimum 6 digits)', 400);
    }

    const isInviteMode = Boolean(input.sendInvite);
    let userPassword = (input.password || '').trim();
    if (!userPassword) {
      if (!isInviteMode) throw new AppError('Password must be at least 6 characters long', 400);
      userPassword = 'P#' + crypto.randomBytes(12).toString('base64url').slice(0, 14);
    } else if (userPassword.length < 6) {
      throw new AppError('Password must be at least 6 characters long', 400);
    }

    const syntheticEmail = `${cleanDigits}${PHONE_EMAIL_DOMAIN}`;
    const displayName = (input.displayName || '').trim() || `Staff ${cleanDigits}`;
    const parsedRoleId = input.roleId != null && input.roleId !== '' ? Number(input.roleId) : null;

    const existingAccount = await prisma.users.findFirst({
      where: { email: { equals: syntheticEmail, mode: 'insensitive' }, deleted_at: null },
    });

    let userId: string;
    if (existingAccount) {
      userId = existingAccount.id;
      const meta = { ...((existingAccount.raw_user_meta_data as any) || {}), display_name: displayName, phone: cleanDigits, is_phone_account: true, invite_pending: isInviteMode };
      const data: any = { raw_user_meta_data: meta };
      if (isInviteMode) {
        data.email_confirmed_at = existingAccount.email_confirmed_at ?? new Date();
      } else if (input.password && input.password.length >= 6) {
        data.encrypted_password = await bcrypt.hash(input.password, 10);
        data.email_confirmed_at = existingAccount.email_confirmed_at ?? new Date();
      }
      await prisma.users.update({ where: { id: userId }, data });
    } else {
      userId = await createLocalAccount({
        email: syntheticEmail,
        password: userPassword,
        confirmed: true,
        metadata: { display_name: displayName, phone: cleanDigits, is_phone_account: true, invite_pending: isInviteMode },
      });
    }

    const existingAssignment = await prisma.user_role_assignments.findFirst({
      where: { email: { equals: syntheticEmail, mode: 'insensitive' } },
    });
    if (existingAssignment) {
      await prisma.user_role_assignments.update({
        where: { id: existingAssignment.id },
        data: {
          user_id: userId,
          display_name: displayName,
          role_id: parsedRoleId,
          deleted_at: null,
          deleted_by: null,
        },
      });
    } else {
      await prisma.user_role_assignments.create({
        data: { email: syntheticEmail, user_id: userId, display_name: displayName, role_id: parsedRoleId },
      });
    }

    if (input.employeeId) {
      const stripped = cleanDigits.replace(/^0+/, '');
      const duplicate = await prisma.employees.findFirst({
        where: {
          id: { not: input.employeeId },
          deleted_at: null,
          OR: [{ phone: cleanDigits }, { phone: `0${stripped}` }, { phone: stripped }, { phone: `855${stripped}` }],
        },
        select: { id: true, first_name: true, last_name: true },
      });
      if (duplicate) {
        throw new AppError(
          `Phone number ${input.phone} is already registered to another employee (${duplicate.first_name} ${duplicate.last_name}). Duplicate phone numbers are not allowed.`,
          400
        );
      }
      const currentEmp = await prisma.employees.findUnique({
        where: { id: input.employeeId },
        select: { email: true },
      });
      await prisma.employees.update({
        where: { id: input.employeeId },
        data: {
          phone: cleanDigits,
          ...(isPhoneSyntheticEmail(currentEmp?.email) ? { email: null } : {}),
        },
      });
    }

    if (isInviteMode) {
      const base = resolveRedirectBase(input.redirectTo);
      const token = await issueOneTimeToken(userId, 'invite', INVITE_TOKEN_TTL_HOURS * 60 * 60 * 1000);
      const employee = input.employeeId
        ? await prisma.employees.findUnique({ where: { id: input.employeeId }, select: { phone: true } })
        : null;
      const phoneForTelegram = employee?.phone || cleanDigits;
      try {
        const settings = await prisma.system_settings.findMany({
          where: { key: { in: ['telegram_bot_token', 'telegram_otp_chat_id', 'telegram_group_chat_id'] } },
        });
        const map: Record<string, string> = {};
        settings.forEach((s) => { if (s.value) map[s.key] = s.value; });
        const botToken = env.TELEGRAM_BOT_TOKEN || map.telegram_bot_token;
        const chatId = map.telegram_otp_chat_id || map.telegram_group_chat_id || env.TELEGRAM_CHAT_ID;
        if (botToken && chatId) {
          await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: chatId,
              text: `📨 <b>Account Setup Link</b>\n\n👤 ${displayName}\n📱 ${phoneForTelegram}\n🔗 ${base}?token=${token}`,
              parse_mode: 'HTML',
            }),
          });
        }
      } catch (err: any) {
        logger.warn('[AdminAuth] Telegram invite notification failed:', err?.message || err);
      }
    }

    return { success: true, user_id: userId };
  }

  /**
   * Role assignment management (ported from manage-user-role).
   */
