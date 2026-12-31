import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { AppError, NotFoundError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';

import { PHONE_EMAIL_DOMAIN, INVITE_TOKEN_TTL_HOURS, normalizePhone, isPhoneSyntheticEmail, escapeHtml, callerRole, assertUserManager, createLocalAccount, issueOneTimeToken, resolveRedirectBase } from './admin-auth-helpers.js';
import { assertCanManageAccount, loadGrantRole } from './account-access.js';
import type { GrantRole } from '../policies/role-grant-policy.js';

const MIN_PHONE_DIGITS = 6;
const MIN_PASSWORD_LENGTH = 6;
const PASSWORD_ERROR = 'Password must be at least 6 characters long';

type CreatePhoneUserInput = {
  employeeId?: string;
  phone: string;
  password?: string;
  displayName?: string;
  roleId?: string | number | null;
  sendInvite?: boolean;
  redirectTo?: string;
};

type PhoneProfile = {
  display_name: string;
  phone: string;
  is_phone_account: true;
  invite_pending: boolean;
};

type ExistingUser = NonNullable<Awaited<ReturnType<typeof prisma.users.findFirst>>>;

// ---------- small pure helpers ----------

function parseRoleId(roleId: string | number | null | undefined): number | null {
  if (roleId == null || roleId === '') return null;
  return Number(roleId);
}

function generateTempPassword(): string {
  return 'P#' + crypto.randomBytes(12).toString('base64url').slice(0, 14);
}

function resolvePassword(rawPassword: string | undefined, isInviteMode: boolean): string {
  const provided = (rawPassword || '').trim();
  if (!provided) {
    if (!isInviteMode) throw new AppError(PASSWORD_ERROR, 400);
    return generateTempPassword();
  }
  if (provided.length < MIN_PASSWORD_LENGTH) throw new AppError(PASSWORD_ERROR, 400);
  return provided;
}

function phoneVariants(cleanDigits: string): string[] {
  const stripped = cleanDigits.replace(/^0+/, '');
  return [cleanDigits, `0${stripped}`, stripped, `855${stripped}`];
}

// ---------- account ----------

async function buildExistingAccountUpdate(existing: ExistingUser, profile: PhoneProfile, password: string, hasProvidedPassword: boolean, isInviteMode: boolean) {
  const data: any = {
    raw_user_meta_data: { ...(existing.raw_user_meta_data as any), ...profile },
  };
  const hasNewPassword = !isInviteMode && hasProvidedPassword;
  if (hasNewPassword) {
    data.encrypted_password = await bcrypt.hash(password, 10);
  }
  if (isInviteMode || hasNewPassword) {
    data.email_confirmed_at = existing.email_confirmed_at ?? new Date();
  }
  return data;
}

async function upsertPhoneAccount(syntheticEmail: string, profile: PhoneProfile, password: string, hasProvidedPassword: boolean, isInviteMode: boolean): Promise<string> {
  const existing = await prisma.users.findFirst({
    where: { email: { equals: syntheticEmail, mode: 'insensitive' }, deleted_at: null },
  });

  if (!existing) {
    return createLocalAccount({ email: syntheticEmail, password, confirmed: true, metadata: profile });
  }
  // A setup link goes to a shared chat, so it must never open an account someone already uses.
  if (isInviteMode && !(existing.raw_user_meta_data as any)?.invite_pending) {
    throw new AppError('This phone number already has an active account. Set a new password instead of sending an invite.', 400);
  }

  const data = await buildExistingAccountUpdate(existing, profile, password, hasProvidedPassword, isInviteMode);
  await prisma.users.update({ where: { id: existing.id }, data });
  return existing.id;
}

// ---------- role assignment ----------

async function upsertRoleAssignment(syntheticEmail: string, userId: string, displayName: string, roleId: number | null) {
  const existing = await prisma.user_role_assignments.findFirst({
    where: { email: { equals: syntheticEmail, mode: 'insensitive' } },
  });

  if (!existing) {
    await prisma.user_role_assignments.create({
      data: { email: syntheticEmail, user_id: userId, display_name: displayName, role_id: roleId },
    });
    return;
  }

  await prisma.user_role_assignments.update({
    where: { id: existing.id },
    data: { user_id: userId, display_name: displayName, role_id: roleId ?? undefined, deleted_at: null, deleted_by: null },
  });
}

// ---------- employee ----------

async function assertPhoneNotDuplicated(employeeId: string, cleanDigits: string, rawPhone: string) {
  const duplicate = await prisma.employees.findFirst({
    where: {
      id: { not: employeeId },
      deleted_at: null,
      OR: phoneVariants(cleanDigits).map((phone) => ({ phone })),
    },
    select: { id: true, first_name: true, last_name: true },
  });
  if (!duplicate) return;
  throw new AppError(
    `Phone number ${rawPhone} is already registered to another employee (${duplicate.first_name} ${duplicate.last_name}). Duplicate phone numbers are not allowed.`,
    400
  );
}

async function linkEmployeePhone(employeeId: string, cleanDigits: string, currentEmail: string | null) {
  const clearSyntheticEmail = isPhoneSyntheticEmail(currentEmail);
  await prisma.employees.update({
    where: { id: employeeId },
    data: { phone: cleanDigits, ...(clearSyntheticEmail ? { email: null } : {}) },
  });
}

async function validateEmployeePhone(employeeId: string, cleanDigits: string, rawPhone: string): Promise<string | null> {
  await assertPhoneNotDuplicated(employeeId, cleanDigits, rawPhone);
  const employee = await prisma.employees.findUnique({ where: { id: employeeId }, select: { email: true } });
  if (!employee) throw new NotFoundError('Employee not found');
  return employee.email;
}

// ---------- telegram invite ----------

async function loadTelegramConfig(): Promise<{ botToken?: string; chatId?: string }> {
  const rows = await prisma.system_settings.findMany({
    where: { key: { in: ['telegram_bot_token', 'telegram_otp_chat_id', 'telegram_group_chat_id'] } },
  });
  const map: Record<string, string> = {};
  for (const row of rows) {
    if (row.value) map[row.key] = row.value;
  }
  return {
    botToken: map.telegram_bot_token?.trim() || env.TELEGRAM_BOT_TOKEN,
    chatId: map.telegram_otp_chat_id || map.telegram_group_chat_id || env.TELEGRAM_CHAT_ID,
  };
}

async function sendSetupLinkToTelegram(displayName: string, phone: string, link: string) {
  try {
    const { botToken, chatId } = await loadTelegramConfig();
    if (!botToken || !chatId) return;
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `📨 <b>Account Setup Link</b>\n\n👤 ${escapeHtml(displayName)}\n📱 ${escapeHtml(phone)}\n🔗 ${link}`,
        parse_mode: 'HTML',
      }),
    });
  } catch (err: any) {
    logger.warn('[AdminAuth] Telegram invite notification failed:', err?.message || err);
  }
}

async function sendInvite(userId: string, displayName: string, cleanDigits: string, input: CreatePhoneUserInput) {
  const base = resolveRedirectBase();
  const token = await issueOneTimeToken(userId, 'invite', INVITE_TOKEN_TTL_HOURS * 60 * 60 * 1000);
  const employee = input.employeeId
    ? await prisma.employees.findUnique({ where: { id: input.employeeId }, select: { phone: true } })
    : null;
  await sendSetupLinkToTelegram(displayName, employee?.phone || cleanDigits, `${base}?token=${token}`);
}

// ---------- main ----------

export async function createPhoneUser(callerUserId: string, callerEmail: string | undefined, input: CreatePhoneUserInput) {
  const caller = await callerRole(callerUserId, callerEmail);
  assertUserManager(caller);

  const cleanDigits = normalizePhone(input.phone || '');
  if (cleanDigits.length < MIN_PHONE_DIGITS) {
    throw new AppError('Please enter a valid phone number (minimum 6 digits)', 400);
  }

  const isInviteMode = Boolean(input.sendInvite);
  const password = resolvePassword(input.password, isInviteMode);
  const syntheticEmail = `${cleanDigits}${PHONE_EMAIL_DOMAIN}`;
  const displayName = (input.displayName || '').trim() || `Staff ${cleanDigits}`;
  const roleId = parseRoleId(input.roleId);
  const profile: PhoneProfile = { display_name: displayName, phone: cleanDigits, is_phone_account: true, invite_pending: isInviteMode };

  await assertCanManageAccount(
    caller as unknown as GrantRole,
    { email: syntheticEmail, employeeId: input.employeeId },
    roleId == null ? null : await loadGrantRole(roleId),
    { userId: callerUserId, email: callerEmail },
  );

  // Validate before any writes so a duplicate phone doesn't leave a half-created user behind.
  const employeeEmail = input.employeeId ? await validateEmployeePhone(input.employeeId, cleanDigits, input.phone) : null;

  const userId = await upsertPhoneAccount(syntheticEmail, profile, password, Boolean(input.password?.trim()), isInviteMode);
  await upsertRoleAssignment(syntheticEmail, userId, displayName, roleId);
  if (input.employeeId) await linkEmployeePhone(input.employeeId, cleanDigits, employeeEmail);
  if (isInviteMode) await sendInvite(userId, displayName, cleanDigits, input);

  return { success: true, user_id: userId };
}
