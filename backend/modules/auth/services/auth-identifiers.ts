import { prisma } from '../../../config/database.js';

const PHONE_EMAIL_DOMAIN = '@phone.hrmsystem.local';

export function phoneLoginVariants(identifier: string): { emails: string[]; phones: string[] } | null {
  const clean = identifier.trim().toLowerCase();
  const phoneInput = clean.endsWith(PHONE_EMAIL_DOMAIN)
    ? clean.slice(0, -PHONE_EMAIL_DOMAIN.length) : clean;
  if (phoneInput.includes('@') || !/^[\d\s+\-().]+$/.test(phoneInput)) return null;
  const raw = phoneInput.replace(/\D/g, '');
  if (raw.length < 6) return null;
  let national = raw.startsWith('0') ? raw : `0${raw}`;
  if (raw.startsWith('855') && raw.length >= 11) national = `0${raw.slice(3)}`;
  const tail = national.slice(1);
  return {
    emails: [...new Set([`${national}${PHONE_EMAIL_DOMAIN}`, `${raw}${PHONE_EMAIL_DOMAIN}`])],
    phones: [...new Set([phoneInput.trim(), national, tail, `855${tail}`, `+855${tail}`])],
  };
}

export async function assignedRoleName(userId: string, email?: string | null): Promise<string | null> {
  const assignment = await prisma.user_role_assignments.findFirst({
    where: {
      deleted_at: null,
      OR: [
        { user_id: userId },
        ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : []),
      ],
    },
    select: { app_roles: { select: { name: true } } },
    orderBy: { updated_at: 'desc' },
  });
  return assignment?.app_roles?.name || null;
}

