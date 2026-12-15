import type { Prisma, employees } from '@prisma/client';
import type { AuthenticatedUser } from '../../../shared/middleware/auth.middleware.js';
import { assertRecordAccess, getModuleAccessForUser, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { PAYROLL_FIELDS } from '../../employees/policies/employee-update-policy.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { sameFieldValue } from './movement-patch-policy.js';

type MovementPatch = Record<string, unknown>;
type MovementEmployee = employees;
type PersonReference = { idField: 'reports_to' | 'head_of_department_id'; nameField: 'line_manager' | 'head_of_department' };
type ContractDateField = 'contract_effective_date' | 'contract_end_date';
type PersonRow = { display_name: string | null; full_name: string | null; first_name: string | null; last_name: string | null };

const PERSON_REFERENCES: readonly PersonReference[] = [
  { idField: 'reports_to', nameField: 'line_manager' },
  { idField: 'head_of_department_id', nameField: 'head_of_department' },
];

/** Lets a bulk caller fetch a user's module access once and reuse it for every row, instead of re-querying per row. */
export type MovementAccessCache = Map<string, ModuleAccess>;

async function cachedModuleAccess(tx: Prisma.TransactionClient, user: AuthenticatedUser, module: string, cache?: MovementAccessCache): Promise<ModuleAccess> {
  if (!cache) return getModuleAccessForUser(user, module, tx);
  const cached = cache.get(module);
  if (cached) return cached;
  const access = await getModuleAccessForUser(user, module, tx);
  cache.set(module, access);
  return access;
}

export async function assertMovementAccess(tx: Prisma.TransactionClient, user: AuthenticatedUser, employee: Pick<employees, 'id' | 'branch_id'>, patch: Record<string, unknown>, cache?: MovementAccessCache) {
  const access = await cachedModuleAccess(tx, user, 'employees', cache);
  const target = { employeeId: employee.id, branchId: employee.branch_id };
  assertRecordAccess(access, target, { allowOwn: false });
  const destination = 'branch_id' in patch ? patch.branch_id as string | null : employee.branch_id;
  if (destination !== employee.branch_id) assertRecordAccess(access, { branchId: destination }, { allowOwn: false });
  if (Object.keys(patch).some((key) => PAYROLL_FIELDS.has(key))) {
    const payroll = await cachedModuleAccess(tx, user, 'payroll', cache);
    assertRecordAccess(payroll, target, { allowOwn: false });
    if (destination !== employee.branch_id) assertRecordAccess(payroll, { branchId: destination }, { allowOwn: false });
  }
}

export async function resolveMovementReferences(tx: Prisma.TransactionClient, employee: employees, patch: Record<string, unknown>) {
  await resolveJoinReferences(tx, employee, patch);
  assertContractDates(employee, patch);
  return patch;
}

export async function resolveJoinReferences(tx: Prisma.TransactionClient, employee: employees, patch: Record<string, unknown>) {
  const branchId = movementBranchId(employee, patch);
  await resolveBusinessUnit(tx, patch, branchId);
  await resolveSiteLocation(tx, employee, patch, branchId);
  await resolveWorkLocationSite(tx, employee, patch, branchId);
  await resolvePeopleReferences(tx, employee, patch);
  return patch;
}

export async function resolveMovementAuthorizer(tx: Prisma.TransactionClient, id: string | null, now: Date): Promise<AuthenticatedUser> {
  if (!id) throw new ForbiddenError('Movement authorizer is unavailable');
  const user = await tx.users.findFirst({ where: { id, deleted_at: null }, select: { id: true, email: true, banned_until: true } });
  if (!user || (user.banned_until && user.banned_until > now)) throw new ForbiddenError('Movement authorizer is unavailable');
  const email = user.email ?? '';
  const rawPhone = email.toLowerCase().endsWith('@phone.hrmsystem.local') ? email.split('@')[0].replace(/\D/g, '') : '';
  const national = rawPhone.startsWith('855') ? `0${rawPhone.slice(3)}` : rawPhone;
  const tail = national.replace(/^0+/, '');
  const employee = await tx.employees.findFirst({ where: { deleted_at: null, OR: [
    { id }, ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : []),
    ...(tail ? [{ phone: { in: [national, tail, `855${tail}`, `+855${tail}`] } }] : []),
  ] }, select: { id: true, branch_id: true } });
  return { id, email, employeeId: employee?.id, branchId: employee?.branch_id ?? undefined };
}

function movementBranchId(employee: MovementEmployee, patch: MovementPatch): string | null {
  if ('branch_id' in patch) return (patch.branch_id as string | null | undefined) ?? null;
  return employee.branch_id;
}

async function resolveBusinessUnit(tx: Prisma.TransactionClient, patch: MovementPatch, branchId: string | null): Promise<void> {
  if (!('branch_id' in patch) && !('bu_full_name' in patch)) return;
  const branch = branchId ? await tx.branches.findFirst({ where: { id: branchId, deleted_at: null }, select: { name: true } }) : null;
  if (branchId && !branch) throw new ValidationError('Select an existing business unit');
  if (!('branch_id' in patch) && patch.bu_full_name !== branch?.name) throw new ValidationError('Select the business unit rather than changing its name');
  patch.bu_full_name = branch?.name ?? null;
}

async function resolveSiteLocation(tx: Prisma.TransactionClient, employee: MovementEmployee, patch: MovementPatch, branchId: string | null): Promise<void> {
  if (!('site' in patch) || 'default_work_location_id' in patch) return;
  if (sameFieldValue('site', patch.site, employee.site)) return;
  if (patch.site == null) {
    patch.default_work_location_id = null;
    return;
  }
  if (!branchId) throw new ValidationError('Select a business unit for the work location');
  const siteName = String(patch.site as string);
  const locations = await tx.work_locations.findMany({ where: { name: { equals: siteName, mode: 'insensitive' }, branch_id: branchId, deleted_at: null }, select: { id: true, name: true } });
  if (locations.length === 0) throw new ValidationError(`No work location named "${siteName}" exists for this business unit`, { code: 'WORK_LOCATION_NOT_FOUND', site: siteName, branchId });
  if (locations.length > 1) throw new ValidationError(`More than one work location is named "${siteName}" in this business unit`, { code: 'AMBIGUOUS_WORK_LOCATION', site: siteName, branchId, candidates: locations.map((l) => ({ id: l.id, name: l.name })) });
  patch.default_work_location_id = locations[0].id;
}

async function resolveWorkLocationSite(tx: Prisma.TransactionClient, employee: MovementEmployee, patch: MovementPatch, branchId: string | null): Promise<void> {
  if (!('default_work_location_id' in patch) && !('branch_id' in patch)) return;
  const locationId = 'default_work_location_id' in patch ? patch.default_work_location_id as string | null : employee.default_work_location_id;
  const location = locationId ? await tx.work_locations.findFirst({ where: { id: locationId, deleted_at: null }, select: { name: true, branch_id: true } }) : null;
  if (locationId && location?.branch_id !== branchId) throw new ValidationError('Work location must belong to the selected business unit');
  patch.site = location?.name ?? null;
}

async function resolvePeopleReferences(tx: Prisma.TransactionClient, employee: MovementEmployee, patch: MovementPatch): Promise<void> {
  for (const reference of PERSON_REFERENCES) {
    await resolvePersonReference(tx, employee, patch, reference);
  }
}

async function resolvePersonReference(tx: Prisma.TransactionClient, employee: MovementEmployee, patch: MovementPatch, reference: PersonReference): Promise<void> {
  await resolvePersonIdFromName(tx, employee, patch, reference);
  if (!(reference.idField in patch)) return;
  await writePersonName(tx, employee, patch, reference);
}

async function resolvePersonIdFromName(tx: Prisma.TransactionClient, employee: MovementEmployee, patch: MovementPatch, reference: PersonReference): Promise<void> {
  if (reference.idField in patch) return;
  if (!(reference.nameField in patch)) return;
  if (sameFieldValue(reference.nameField, patch[reference.nameField], employee[reference.nameField])) return;
  if (patch[reference.nameField] == null) {
    patch[reference.idField] = null;
    return;
  }
  const name = String(patch[reference.nameField] as string);
  const people = await tx.employees.findMany({ where: { deleted_at: null, OR: [{ display_name: name }, { full_name: name }, { kh_name: name }] }, select: { id: true }, take: 2 });
  if (people.length !== 1) throw new ValidationError('Select the supervisor or head of department by employee');
  patch[reference.idField] = people[0].id;
}

async function writePersonName(tx: Prisma.TransactionClient, employee: MovementEmployee, patch: MovementPatch, reference: PersonReference): Promise<void> {
  const id = patch[reference.idField] as string | null;
  if (reference.idField === 'reports_to' && id === employee.id) throw new ValidationError('An employee cannot report to themselves');
  const person = id ? await tx.employees.findFirst({ where: { id, deleted_at: null }, select: { display_name: true, full_name: true, first_name: true, last_name: true } }) : null;
  if (id && !person) throw new ValidationError('Supervisor or head of department must be an existing employee');
  patch[reference.nameField] = personDisplayName(person);
}

function personDisplayName(person: PersonRow | null): string | null {
  if (!person) return null;
  if (person.display_name) return person.display_name;
  if (person.full_name) return person.full_name;
  return `${person.last_name} ${person.first_name}`.trim();
}

export function assertContractDates(employee: MovementEmployee, patch: MovementPatch): void {
  const start = contractDate(employee, patch, 'contract_effective_date');
  const end = contractDate(employee, patch, 'contract_end_date');
  if (!start || !end) return;
  if (end.getTime() < start.getTime()) throw new ValidationError('Contract end date cannot precede its start date');
}

function contractDate(employee: MovementEmployee, patch: MovementPatch, field: ContractDateField): Date | null {
  const value = field in patch ? patch[field] : employee[field];
  if (value == null || value === '') return null;
  if (value instanceof Date) return value;
  return new Date(String(value as string | number));
}
