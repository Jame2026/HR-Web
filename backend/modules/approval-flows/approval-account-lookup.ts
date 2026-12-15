import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;
const PHONE_EMAIL_DOMAIN = '@phone.hrmsystem.local';

export const reviewerSubjectSelect = {
  id: true, email: true, phone: true, branch_id: true, reports_to: true, line_manager: true,
  head_of_department: true, head_of_department_id: true, leave_approval_condition: true, display_name: true,
  first_name: true, last_name: true, bu_full_name: true, site: true, department: true, position: true, employment_type: true,
} as const;

export type ReviewerSubject = Prisma.employeesGetPayload<{ select: typeof reviewerSubjectSelect }>;
export type ReviewerPerson = { employeeId: string; name: string; userIds: string[] };

/** Name to show for an employee: display name, else "Last First", else "Employee". */
export function employeeDisplayName(employee: Pick<ReviewerSubject, 'display_name' | 'last_name' | 'first_name'>) {
  return employee.display_name || [employee.last_name, employee.first_name].filter(Boolean).join(' ') || 'Employee';
}

/** Every phone and phone-login email form an input can match (with or without the country code or leading 0); empty when it isn't a phone number. */
export function buildPhoneLookupVariants(value?: string | null): { phones: string[]; emails: string[] } {
  const trimmed = value?.trim() || '';
  if (!trimmed) return { phones: [], emails: [] };
  const lower = trimmed.toLowerCase();
  const rawInput = lower.endsWith(PHONE_EMAIL_DOMAIN) ? lower.slice(0, -PHONE_EMAIL_DOMAIN.length) : trimmed;
  if (rawInput.includes('@')) return { phones: [], emails: [] };
  const raw = rawInput.replace(/\D/g, '');
  if (raw.length < 6) return { phones: [], emails: [] };
  let national = raw;
  if (raw.startsWith('855') && raw.length >= 11) national = `0${raw.slice(3)}`;
  else if (!raw.startsWith('0')) national = `0${raw}`;
  const tail = national.slice(1);
  return {
    phones: [...new Set([rawInput, national, tail, `855${tail}`, `+855${tail}`].filter(Boolean))],
    emails: [...new Set([`${national}${PHONE_EMAIL_DOMAIN}`, `${raw}${PHONE_EMAIL_DOMAIN}`, `855${tail}${PHONE_EMAIL_DOMAIN}`])],
  };
}

/** Adds a user id to the set stored under `key`, creating the set the first time. */
function addUserToLookupMap(map: Map<string, Set<string>>, key: string, userId: string) {
  let set = map.get(key);
  if (!set) {
    set = new Set();
    map.set(key, set);
  }
  set.add(userId);
}

type AccountEmployee = Pick<ReviewerSubject, 'id' | 'email' | 'phone' | 'display_name' | 'first_name' | 'last_name'>;

/** Loads role assignments and auth users that could belong to these employees (by id, email or phone). */
async function queryCandidateAccounts(tx: Tx, employeeIds: string[], emails: string[], phones: string[]) {
  const emailFilter = emails.length ? [{ email: { in: emails, mode: 'insensitive' as const } }] : [];
  // Some unit-test transaction mocks have no users table; the real client always does.
  const usersClient = (tx as Partial<Pick<Tx, 'users'>>).users;
  return Promise.all([
    tx.user_role_assignments.findMany({
      where: { deleted_at: null, OR: [{ user_id: { in: employeeIds } }, ...emailFilter] },
      select: { user_id: true, email: true },
    }),
    usersClient?.findMany
      ? usersClient.findMany({
          where: {
            deleted_at: null,
            OR: [{ id: { in: employeeIds } }, ...emailFilter, ...(phones.length ? [{ phone: { in: phones } }] : [])],
          },
          select: { id: true, email: true, phone: true, banned_until: true },
        })
      : Promise.resolve([]),
  ]);
}

/** Active login ids, plus maps from email and phone to the login ids that use them. Banned users are left out. */
function buildAccountLookups(
  accounts: { user_id: string | null; email: string | null }[],
  users: { id: string; email: string | null; phone: string | null; banned_until: Date | null }[],
) {
  const now = new Date();
  const activeUserIds = new Set<string>();
  const emailToUserIds = new Map<string, Set<string>>();
  const phoneToUserIds = new Map<string, Set<string>>();
  for (const account of accounts) {
    if (!account.user_id) continue;
    activeUserIds.add(account.user_id);
    if (account.email) addUserToLookupMap(emailToUserIds, account.email.trim().toLowerCase(), account.user_id);
  }
  for (const user of users) {
    if (user.banned_until && user.banned_until > now) continue;
    activeUserIds.add(user.id);
    if (user.email) {
      addUserToLookupMap(emailToUserIds, user.email.trim().toLowerCase(), user.id);
      for (const phone of buildPhoneLookupVariants(user.email).phones) addUserToLookupMap(phoneToUserIds, phone, user.id);
    }
    for (const phone of buildPhoneLookupVariants(user.phone).phones) addUserToLookupMap(phoneToUserIds, phone, user.id);
  }
  return { activeUserIds, emailToUserIds, phoneToUserIds };
}

/**
 * Finds the login accounts of each employee: an account whose id is the employee id, or whose email or phone
 * matches the employee's email or phone (in any common format). Employees without an account get no user ids.
 */
export async function resolveReviewerAccounts(tx: Tx, employees: AccountEmployee[]): Promise<ReviewerPerson[]> {
  if (!employees.length) return [];
  const perEmployee = employees.map(employee => {
    const phoneInfo = buildPhoneLookupVariants(employee.phone);
    const email = employee.email?.trim().toLowerCase();
    return { employee, emails: [...new Set([...(email ? [email] : []), ...phoneInfo.emails])], phones: phoneInfo.phones };
  });
  const [accounts, users] = await queryCandidateAccounts(
    tx,
    employees.map(employee => employee.id),
    [...new Set(perEmployee.flatMap(entry => entry.emails))],
    [...new Set(perEmployee.flatMap(entry => entry.phones))],
  );
  const { activeUserIds, emailToUserIds, phoneToUserIds } = buildAccountLookups(accounts, users);

  return perEmployee.map(({ employee, emails, phones }) => {
    const ids = new Set<string>();
    if (activeUserIds.has(employee.id)) ids.add(employee.id);
    for (const email of emails) emailToUserIds.get(email)?.forEach(id => ids.add(id));
    for (const phone of phones) phoneToUserIds.get(phone)?.forEach(id => ids.add(id));
    return { employeeId: employee.id, name: employeeDisplayName(employee), userIds: [...ids] };
  });
}

/** Build an employee filter matching role assignments by user ID, email, or synthetic phone email. */
export async function buildRoleMembersWhere(
  tx: Tx,
  role: { id: bigint; branch_id: string | null },
  assigned: { email: string; user_id: string | null }[],
): Promise<Prisma.employeesWhereInput> {
  const assignedEmails = [...new Set(assigned.map(account => account.email?.trim()).filter((email): email is string => Boolean(email)))];
  const usersClient = (tx as Partial<Pick<Tx, 'users'>>).users;
  const assignedUsers = assignedEmails.length && usersClient?.findMany
    ? await usersClient.findMany({
        where: { deleted_at: null, email: { in: assignedEmails, mode: 'insensitive' } },
        select: { id: true, email: true, phone: true, banned_until: true },
      })
    : [];
  const now = new Date();
  const validUsers = assignedUsers.filter(user => !user.banned_until || user.banned_until > now);
  const roleUserIds = [...new Set([...assigned.flatMap(account => account.user_id ? [account.user_id] : []), ...validUsers.map(user => user.id)])];
  const rolePhones = [...new Set([
    ...assignedEmails.flatMap(email => buildPhoneLookupVariants(email).phones),
    ...validUsers.flatMap(user => buildPhoneLookupVariants(user.phone).phones),
  ])];
  return {
    ...(role.branch_id && { branch_id: role.branch_id }),
    OR: [
      ...(roleUserIds.length ? [{ id: { in: roleUserIds } }] : []),
      ...(assignedEmails.length ? [{ email: { in: assignedEmails, mode: 'insensitive' as const } }] : []),
      ...(rolePhones.length ? [{ phone: { in: rolePhones } }] : []),
    ],
  };
}

/** Resolve an employee UUID from a stored manager/HoD text name only when uniquely matched. */
export async function resolveEmployeeIdByName(tx: Tx, rawName?: string | null): Promise<string | null> {
  const name = rawName?.trim();
  if (!name) return null;
  const parts = name.split(/\s+/).filter(Boolean);
  const namePair = parts.length === 2
    ? [
        { first_name: { equals: parts[0], mode: 'insensitive' as const }, last_name: { equals: parts[1], mode: 'insensitive' as const } },
        { first_name: { equals: parts[1], mode: 'insensitive' as const }, last_name: { equals: parts[0], mode: 'insensitive' as const } },
      ]
    : [];
  const matches = await tx.employees.findMany({
    where: {
      deleted_at: null,
      status: 'active',
      OR: [
        { display_name: { equals: name, mode: 'insensitive' } },
        { full_name: { equals: name, mode: 'insensitive' } },
        { kh_name: { equals: name, mode: 'insensitive' } },
        ...namePair,
      ],
    },
    select: { id: true },
    take: 2,
  });
  return matches.length === 1 ? matches[0].id : null;
}
