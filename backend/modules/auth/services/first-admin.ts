import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';

const inputSchema = z.object({
  email: z.email().transform((value) => value.trim().toLowerCase()),
  password: z.string().min(12, 'Password needs at least 12 characters').max(72),
  displayName: z.string().trim().min(1).max(200),
});

export type FirstAdminInput = z.input<typeof inputSchema>;

/**
 * Creates the first administrator of a new installation. It refuses as soon as any sign-in
 * account exists, so it cannot be used to add a hidden admin to a system already in use.
 */
export async function createFirstAdmin(db: PrismaClient, input: FirstAdminInput) {
  const { email, password, displayName } = inputSchema.parse(input);
  const passwordHash = await bcrypt.hash(password, 10);

  return db.$transaction(async (tx) => {
    // Held until commit, so two runs cannot both see an empty installation.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('first-admin'))`;
    if (await tx.users.count()) throw new Error('This installation already has accounts. Ask an administrator to invite you.');

    const role = await tx.app_roles.findFirst({ where: { is_admin: true, branch_id: null } })
      ?? await tx.app_roles.create({ data: { name: 'Super Admin', category: 'super_admin', is_admin: true, allowed_modules: ['*'] } });
    const now = new Date();
    const user = await tx.users.create({
      data: {
        id: crypto.randomUUID(), aud: 'authenticated', role: 'authenticated', email,
        encrypted_password: passwordHash, email_confirmed_at: now, raw_user_meta_data: { display_name: displayName },
        is_sso_user: false, is_anonymous: false, created_at: now, updated_at: now,
      },
    });
    // A migration may have left an unused assignment for this email; reuse it.
    await tx.user_role_assignments.deleteMany({ where: { email: { equals: email, mode: 'insensitive' } } });
    await tx.user_role_assignments.create({ data: { user_id: user.id, email, display_name: displayName, role_id: role.id } });
    return { userId: user.id, email };
  });
}
