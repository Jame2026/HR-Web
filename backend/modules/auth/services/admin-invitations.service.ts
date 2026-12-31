import { prisma } from '../../../config/database.js';
import { AppError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';
import { createSmtpTransporter } from '../../../services/smtp.service.js';

import { INVITE_TOKEN_TTL_HOURS, MOBILE_BRIDGE_HOST, callerRole, assertUserManager, createLocalAccount, issueOneTimeToken, resolveRedirectBase, buildInviteEmail } from './admin-auth-helpers.js';
import { assertCanManageAccount, loadGrantRole } from './account-access.js';
import type { GrantRole } from '../policies/role-grant-policy.js';

type InviteInput = { email: string; displayName?: string | null; roleId?: string | number | null; redirectTo?: string };
type RoleAssignment = Awaited<ReturnType<typeof prisma.user_role_assignments.findFirst>>;
type UserAccount = Awaited<ReturnType<typeof prisma.users.findUnique>>;

async function ensureInviteAccount(email: string, input: InviteInput, roleId: number | null, existing: RoleAssignment, account: UserAccount): Promise<string> {
  const isConfirmed = Boolean(account?.email_confirmed_at ?? account?.confirmed_at);
  if (account && isConfirmed && !(account.raw_user_meta_data as any)?.invite_pending) {
    throw new AppError('User already has an active account', 400);
  }
  if (account) {
    if (input.displayName || roleId != null) {
      await prisma.user_role_assignments.updateMany({
        where: { email: { equals: email, mode: 'insensitive' } },
        data: { display_name: input.displayName ?? undefined, role_id: roleId ?? undefined },
      });
    }
    return account.id;
  }
  if (existing) {
    await prisma.user_role_assignments.update({ where: { id: existing.id }, data: { display_name: input.displayName || null, role_id: roleId ?? undefined } });
  } else {
    await prisma.user_role_assignments.create({ data: { email, display_name: input.displayName || null, role_id: roleId } });
  }
  const userId = await createLocalAccount({
    email, confirmed: false, metadata: { display_name: input.displayName || email.split('@')[0], invite_pending: true },
  });
  await prisma.user_role_assignments.updateMany({ where: { email: { equals: email, mode: 'insensitive' } }, data: { user_id: userId } });
  return userId;
}

export async function inviteUser(callerUserId: string, callerEmail: string | undefined, input: InviteInput) {
    const role = await callerRole(callerUserId, callerEmail);
    assertUserManager(role);

    const email = input.email.trim().toLowerCase();
    if (!email) throw new AppError('Email is required', 400);
    const roleId = input.roleId != null && input.roleId !== '' ? Number(input.roleId) : null;

    const existing = await prisma.user_role_assignments.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });

    const existingAccount = existing?.user_id
      ? await prisma.users.findUnique({ where: { id: existing.user_id } })
      : await prisma.users.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, deleted_at: null } });

    await assertCanManageAccount(
      role as unknown as GrantRole,
      { email, userId: existing?.user_id },
      roleId == null ? null : await loadGrantRole(roleId),
      { userId: callerUserId, email: callerEmail },
    );

    const userId = await ensureInviteAccount(email, input, roleId, existing, existingAccount);

    const base = resolveRedirectBase();
    const token = await issueOneTimeToken(userId, 'invite', INVITE_TOKEN_TTL_HOURS * 60 * 60 * 1000);
    const webLink = `${base}?token=${token}`;
    const mobileBridgeUrl = MOBILE_BRIDGE_HOST ? `http://${MOBILE_BRIDGE_HOST}/open-app?token=${token}` : undefined;

    const resolvedName = input.displayName || (existingAccount?.raw_user_meta_data as any)?.display_name || email.split('@')[0];

    try {
      const { transporter, from } = await createSmtpTransporter();
      await transporter.sendMail({
        from,
        to: email,
        subject: existingAccount ? 'Your Samaki invitation — new setup link' : "You're invited to Samaki — Set up your account (link valid 24 hrs)",
        html: buildInviteEmail(resolvedName, webLink, mobileBridgeUrl),
      });
    } catch (err: any) {
      logger.error('[AdminAuth] Invite email failed:', err?.message || err);
      throw new AppError(`User was created but the invitation email failed to send — ${err?.message || String(err)}`, 500);
    }

    return { success: true, message: existingAccount ? 'Invitation resent successfully' : 'Invitation sent successfully', user: { id: userId, email } };
  }

