import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/http-error.js';
import { logger } from '../config/logger.js';
import { createSmtpTransporter } from './smtp.service.js';
import { sendTelegramNotification } from './telegram.service.js';

const PHONE_EMAIL_DOMAIN = '@phone.hrmsystem.local';
const INVITE_TOKEN_TTL_HOURS = 24;
const MOBILE_BRIDGE_HOST = process.env.MOBILE_BRIDGE_HOST || '192.168.20.48:8080';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function normalizePhone(phone: string): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('855') && digits.length >= 11) {
    digits = '0' + digits.slice(3);
  }
  return digits;
}

function isPhoneSyntheticEmail(email?: string | null): boolean {
  return !!email && email.toLowerCase().endsWith(PHONE_EMAIL_DOMAIN);
}

async function callerRole(userId: string, email?: string) {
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

function isBranchAdminName(name?: string | null): boolean {
  return !!name && (/branch\s*admin|bu\s*.*admin|bu\s*ceo/i.test(name));
}

function assertUserManager(role: { is_admin?: boolean | null; name?: string | null } | null) {
  if (!role?.is_admin && !isBranchAdminName(role?.name)) {
    throw new AppError('Not authorized', 403);
  }
}

async function createLocalAccount(input: {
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

async function issueOneTimeToken(userId: string, purpose: string, ttlMs: number): Promise<string> {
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

function resolveRedirectBase(redirectTo?: string): string {
  const defaultAppUrl = (env.FRONTEND_URL || 'http://localhost:3002').replace(/\/$/, '');
  const defaultRedirectUrl = `${defaultAppUrl}/reset-password`;
  const resolved =
    !redirectTo || redirectTo.includes('localhost') || redirectTo.includes('127.0.0.1') || redirectTo.includes('supabase.co')
      ? defaultRedirectUrl
      : redirectTo;
  return resolved.split('?')[0].replace(/\/$/, '');
}

function buildInviteEmail(name: string, webLink: string, mobileBridgeUrl: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>You're invited to join HR System</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.5; color: #1e293b; background-color: #f8fafc; margin: 0; padding: 32px 16px;">
  <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 36px 32px;">
    <h1 style="color: #0f172a; font-size: 24px; font-weight: 700; margin: 0 0 14px 0;">You're invited to join HR System</h1>
    <p style="font-size: 15px; color: #475569; line-height: 1.6; margin: 0 0 24px 0;">
      Hello <strong>${name}</strong>,<br><br>
      You have been invited to join <strong>HR System</strong>. Accept the invitation to set your password and get started.
    </p>
    <div style="margin-bottom: 12px;">
      <a href="${webLink}" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 13px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 15px;">Accept invitation</a>
    </div>
    <p style="font-size: 13px; color: #64748b; margin: 0 0 24px 0;">This link expires in ${INVITE_TOKEN_TTL_HOURS} hours.</p>
    <p style="font-size: 13px; color: #64748b;">On a phone? Use this link instead:<br><a href="${mobileBridgeUrl}" style="color: #2563eb; word-break: break-all;">${mobileBridgeUrl}</a></p>
    <div style="padding-top: 20px; border-top: 1px solid #f1f5f9; font-size: 12px; color: #64748b;">
      <p style="margin: 0 0 6px 0;">Button not working? Copy this link into your browser:</p>
      <a href="${webLink}" style="color: #2563eb; word-break: break-all; text-decoration: underline; font-size: 12px;">${webLink}</a>
    </div>
  </div>
</body>
</html>`.trim();
}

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

    const [allAssignments, allRoles] = await Promise.all([
      prisma.user_role_assignments.findMany({
        include: {
          app_roles: {
            select: {
              id: true,
              name: true,
              color: true,
              is_admin: true,
              branch_id: true,
              work_location_id: true,
            },
          },
        },
        orderBy: { created_at: 'desc' },
      }),
      prisma.app_roles.findMany({
        orderBy: { id: 'asc' },
      }),
    ]);

    const mappedAssignments = allAssignments.map((a) => ({
      id: Number(a.id),
      user_id: a.user_id,
      email: a.email,
      display_name: a.display_name,
      role_id: a.role_id != null ? Number(a.role_id) : null,
      created_at: a.created_at,
      updated_at: a.updated_at,
      deleted_at: a.deleted_at,
      deleted_by: a.deleted_by,
      app_roles: a.app_roles
        ? {
            id: Number(a.app_roles.id),
            name: a.app_roles.name,
            color: a.app_roles.color,
            is_admin: a.app_roles.is_admin,
            branch_id: a.app_roles.branch_id,
            work_location_id: a.app_roles.work_location_id,
          }
        : null,
    }));

    const mappedRoles = allRoles.map((r) => ({
      ...r,
      id: Number(r.id),
    }));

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
      assignments: mappedAssignments.filter((a) => !a.deleted_at),
      deleted_assignments: mappedAssignments.filter((a) => a.deleted_at),
      orphaned_auth_user_ids: orphaned,
      deleted_emails: Array.from(deletedEmails),
      deleted_user_ids: Array.from(deletedUserIds),
      roles: mappedRoles,
    };
  }

  /**
   * Invites an email account (ported from invite-user): creates the local
   * account, links the role assignment, emails a one-time setup link.
   */
  async inviteUser(callerUserId: string, callerEmail: string | undefined, input: {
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
  async createPhoneUser(callerUserId: string, callerEmail: string | undefined, input: {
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
  async manageRole(callerUserId: string, callerEmail: string | undefined, input: {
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
      if (input.roleId != null && input.roleId !== '' && Number.isNaN(roleId)) throw new AppError('Valid role_id is required', 400);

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
            data: { role_id: roleId, display_name: input.displayName ?? existing.display_name },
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
