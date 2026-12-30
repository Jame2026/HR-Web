import { prisma } from '../../../config/database.js';

/**
 * True when an account's role was removed (user deleted, or its company moved to the
 * recycle bin) and nothing live replaces it. Accounts that never had a role are not removed.
 */
export async function isAccessRemoved(userId: string, email?: string | null): Promise<boolean> {
  const rows = await prisma.user_role_assignments.findMany({
    where: {
      OR: [
        { user_id: userId },
        ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : []),
      ],
    },
    select: { deleted_at: true },
  });
  return rows.length > 0 && rows.every((row) => row.deleted_at !== null);
}
