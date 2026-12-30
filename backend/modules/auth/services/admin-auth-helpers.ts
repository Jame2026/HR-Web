import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/http-error.js';
import { isBranchAdminName } from '../policies/role-grant-policy.js';

export { isBranchAdminName } from '../policies/role-grant-policy.js';

export const PHONE_EMAIL_DOMAIN = '@phone.hrmsystem.local';
export const INVITE_TOKEN_TTL_HOURS = 24;
/** Optional. The mobile link carries the sign-in token over HTTP, so it is sent only when configured. */
export const MOBILE_BRIDGE_HOST = process.env.MOBILE_BRIDGE_HOST?.trim() || '';

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function normalizePhone(phone: string): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('855') && digits.length >= 11) {
    digits = '0' + digits.slice(3);
  }
  return digits;
}

export function isPhoneSyntheticEmail(email?: string | null): boolean {
  return !!email && email.toLowerCase().endsWith(PHONE_EMAIL_DOMAIN);
}

export async function callerRole(userId: string, email?: string) {
  const assignment = await prisma.user_role_assignments.findFirst({
    where: {
      deleted_at: null,
      OR: [
        { user_id: userId },
        ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : []),
      ],
    },
    include: { app_roles: true },
  });
  return assignment?.app_roles ?? null;
}

export function assertUserManager(role: { is_admin?: boolean | null; name?: string | null } | null) {
  if (!role?.is_admin && !isBranchAdminName(role?.name)) {
    throw new AppError('Not authorized', 403);
  }
}

export async function createLocalAccount(input: {
  email: string;
  password?: string | null;
  confirmed: boolean;
  metadata: Record<string, unknown>;
}): Promise<string> {
  const passwordHash = input.password
    ? await bcrypt.hash(input.password, 10)
    : await bcrypt.hash(crypto.randomBytes(24).toString('base64url'), 10);
  const now = new Date();

  const existing = await prisma.users.findFirst({
    where: { email: { equals: input.email, mode: 'insensitive' }, deleted_at: null },
  });
  if (existing) return existing.id;

  const account = await prisma.users.create({
    data: {
      id: crypto.randomUUID(),
      instance_id: null,
      aud: 'authenticated',
      role: 'authenticated',
      email: input.email,
      encrypted_password: passwordHash,
      email_confirmed_at: input.confirmed ? now : null,
      raw_user_meta_data: input.metadata as any,
      is_sso_user: false,
      is_anonymous: false,
      created_at: now,
      updated_at: now,
    },
  });
  return account.id;
}

export async function issueOneTimeToken(userId: string, purpose: string, ttlMs: number): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');
  await prisma.auth_tokens.create({
    data: {
      purpose,
      user_id: userId,
      token_hash: hashToken(token),
      expires_at: new Date(Date.now() + ttlMs),
    },
  });
  return token;
}

/**
 * Invite and reset links carry a sign-in token, so their address comes only from server
 * configuration, never from the request. FRONTEND_URL may list several origins; the first is used.
 */
export function resolveRedirectBase(): string {
  const appUrl = (env.FRONTEND_URL || 'http://localhost:3002').split(',')[0].trim().replace(/\/+$/, '');
  return `${appUrl}/reset-password`;
}

export function buildInviteEmail(name: string, webLink: string, mobileBridgeUrl?: string): string {
  const mobileLink = mobileBridgeUrl
    ? `<p style="font-size: 13px; color: #64748b;">On a phone? Use this link instead:<br><a href="${mobileBridgeUrl}" style="color: #2563eb; word-break: break-all;">${mobileBridgeUrl}</a></p>`
    : '';
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>You're invited to join Samaki</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.5; color: #1e293b; background-color: #f8fafc; margin: 0; padding: 32px 16px;">
  <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 36px 32px;">
    <h1 style="color: #0f172a; font-size: 24px; font-weight: 700; margin: 0 0 14px 0;">You're invited to join Samaki</h1>
    <p style="font-size: 15px; color: #475569; line-height: 1.6; margin: 0 0 24px 0;">
      Hello <strong>${escapeHtml(name)}</strong>,<br><br>
      You have been invited to join <strong>Samaki</strong>. Accept the invitation to set your password and get started.
    </p>
    <div style="margin-bottom: 12px;">
      <a href="${webLink}" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 13px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 15px;">Accept invitation</a>
    </div>
    <p style="font-size: 13px; color: #64748b; margin: 0 0 24px 0;">This link expires in ${INVITE_TOKEN_TTL_HOURS} hours.</p>
    ${mobileLink}
    <div style="padding-top: 20px; border-top: 1px solid #f1f5f9; font-size: 12px; color: #64748b;">
      <p style="margin: 0 0 6px 0;">Button not working? Copy this link into your browser:</p>
      <a href="${webLink}" style="color: #2563eb; word-break: break-all; text-decoration: underline; font-size: 12px;">${webLink}</a>
    </div>
  </div>
</body>
</html>`.trim();
}

