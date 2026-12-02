import { prisma } from '../../../config/database.js';
import type { AuthenticatedUser } from '../../../shared/middleware/auth.middleware.js';

const ownerSeparator = '--';
const nameCharacters = /^[\p{L}\p{M}\p{N}-]+$/u;
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export async function avatarOwnerFolder(user: AuthenticatedUser) {
  const employee = user.employeeId ? await prisma.employees.findUnique({
    where: { id: user.employeeId, deleted_at: null },
    select: { first_name: true, last_name: true, display_name: true, full_name: true, employee_code: true },
  }) : null;
  const employeeName = [employee?.last_name?.trim(), employee?.first_name?.trim()].filter(Boolean).join(' ')
    || employee?.display_name?.trim() || employee?.full_name?.trim();
  const account = employeeName ? null : await prisma.users.findUnique({
    where: { id: user.id },
    select: { raw_user_meta_data: true },
  });
  const metadata = account?.raw_user_meta_data as Record<string, unknown> | null;
  const name = employeeName || [metadata?.display_name, metadata?.full_name]
    .find((value): value is string => typeof value === 'string' && !!value.trim()) || '';
  const slug = Array.from(name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-'))
    .slice(0, 80).join('').replace(/^-|-$/g, '');
  const code = employee?.employee_code?.trim();
  const safeCode = code && Array.from(code.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}_]+/gu, '-'))
    .slice(0, 80).join('').replace(/^-+|-+$/g, '');
  return safeCode && !uuid.test(safeCode) ? `${slug || 'user'}${ownerSeparator}${safeCode}` : slug || 'user';
}

export function isLegacyAvatarOwnerFolder(folder: string | undefined, userId: string) {
  if (folder === userId) return true;
  const suffix = `${ownerSeparator}${userId}`;
  return !!folder?.endsWith(suffix) && nameCharacters.test(folder.slice(0, -suffix.length));
}
