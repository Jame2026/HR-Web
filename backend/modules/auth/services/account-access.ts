import { prisma } from '../../../config/database.js';
import { AppError, ForbiddenError } from '../../../utils/http-error.js';
import { canManageAccount, isGlobalAdmin, type GrantRole } from '../policies/role-grant-policy.js';

const PHONE_EMAIL_DOMAIN = '@phone.hrmsystem.local';

export interface AccountRef {
  email?: string | null;
  userId?: string | null;
  employeeId?: string | null;
}

export async function loadGrantRole(roleId: number): Promise<GrantRole> {
  const role = await prisma.app_roles.findUnique({ where: { id: roleId } });
  if (!role) throw new AppError('Role not found', 400);
  return role as unknown as GrantRole;
}

/** The same phone forms the sign-in middleware uses to link a phone account to an employee. */
function linkedPhones(email: string) {
  if (!email.endsWith(PHONE_EMAIL_DOMAIN)) return [];
  const digits = email.slice(0, -PHONE_EMAIL_DOMAIN.length).replace(/\D/g, '');
  const national = digits.startsWith('855') ? `0${digits.slice(3)}` : digits;
  const tail = national.replace(/^0+/, '');
  return tail ? [national, tail, `855${tail}`, `+855${tail}`] : [];
}

async function loadTargetAccount({ email, userId, employeeId }: AccountRef) {
  const address = email?.trim().toLowerCase() || '';
  const byEmail = address ? [{ email: { equals: address, mode: 'insensitive' as const } }] : [];
  const assignmentMatches = [...byEmail, ...(userId ? [{ user_id: userId }] : [])];
  const [assignments, account] = await Promise.all([
    assignmentMatches.length
      ? prisma.user_role_assignments.findMany({ where: { OR: assignmentMatches }, include: { app_roles: true } })
      : [],
    address ? prisma.users.findFirst({ where: { ...byEmail[0], deleted_at: null }, select: { id: true } }) : null,
  ]);
  const userIds = [userId, account?.id, ...assignments.map((row) => row.user_id)].filter((id): id is string => Boolean(id));
  const employeeIds = [...userIds, ...(employeeId ? [employeeId] : [])];
  const phones = linkedPhones(address);
  const employeeMatches = [
    ...byEmail,
    ...(employeeIds.length ? [{ id: { in: employeeIds } }] : []),
    ...(phones.length ? [{ phone: { in: phones } }] : []),
  ];
  const employees = employeeMatches.length
    ? await prisma.employees.findMany({ where: { deleted_at: null, OR: employeeMatches }, select: { branch_id: true } })
    : [];
  return {
    currentRoles: assignments.flatMap((row) => (row.app_roles ? [row.app_roles as unknown as GrantRole] : [])),
    employeeBranchIds: employees.map((row) => row.branch_id),
    hasSignInAccount: userIds.length > 0,
  };
}

export interface CompanyMember {
  email?: string | null;
  userId?: string | null;
  roleBranchId?: string | null;
}

const normalizeEmail = (email?: string | null) => email?.trim().toLowerCase() || '';

function isSameAccount(actor: AccountRef, ref: AccountRef) {
  return Boolean((actor.userId && actor.userId === ref.userId)
    || (actor.email && normalizeEmail(actor.email) === normalizeEmail(ref.email)));
}

/** Who belongs to a company: its employees, plus anyone holding one of its roles. */
export async function loadCompanyMembership(branchId: string) {
  const [employees, assignments] = await Promise.all([
    prisma.employees.findMany({ where: { branch_id: branchId, deleted_at: null }, select: { id: true, email: true, phone: true } }),
    prisma.user_role_assignments.findMany({ where: { app_roles: { branch_id: branchId } }, select: { user_id: true, email: true } }),
  ]);
  const userIds = new Set([...employees.map((row) => row.id), ...assignments.map((row) => row.user_id)].filter(Boolean));
  const emails = new Set([...employees, ...assignments].map((row) => normalizeEmail(row.email)).filter(Boolean));
  const phones = new Set(employees.map((row) => row.phone).filter(Boolean));
  return ({ email, userId, roleBranchId }: CompanyMember) => {
    const address = normalizeEmail(email);
    return roleBranchId === branchId
      || Boolean(userId && userIds.has(userId))
      || emails.has(address)
      || linkedPhones(address).some((phone) => phones.has(phone));
  };
}

/** null means every company (global admin); a manager without a company gets nothing. */
export function managedCompanyId(caller: GrantRole | null): string | null {
  if (isGlobalAdmin(caller)) return null;
  if (!caller?.branch_id) throw new ForbiddenError('Your role is not assigned to a company');
  return caller.branch_id;
}

export async function assertCanManageAccount(caller: GrantRole | null, ref: AccountRef, nextRole?: GrantRole | null, actor?: AccountRef) {
  if (isGlobalAdmin(caller)) return;
  if (nextRole && actor && isSameAccount(actor, ref)) throw new ForbiddenError('You cannot change your own role');
  if (!canManageAccount(caller, await loadTargetAccount(ref), nextRole)) {
    throw new ForbiddenError('You can only manage accounts and roles within your own business unit');
  }
}
