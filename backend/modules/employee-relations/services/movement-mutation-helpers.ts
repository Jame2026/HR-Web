import { Prisma, type employee_movements, type employees } from '@prisma/client';
import type { AuthenticatedUser } from '../../../shared/middleware/auth.middleware.js';
import { ConflictError, NotFoundError } from '../../../utils/http-error.js';
import { getCambodiaDateStr } from '../../../utils/time.js';
import { parseMovementPatch, sameFieldValue, snapshotToPatch, type EmployeeDelta } from '../policies/movement-patch-policy.js';

export type Tx = Prisma.TransactionClient;

export const storedDelta = (row: employee_movements): EmployeeDelta => (row.employee_delta ?? {}) as EmployeeDelta;
export const day = (date: Date) => date.toISOString().slice(0, 10);
export const isJoin = (title: string) => title.trim().toLowerCase() === 'join';
export const timestamp = (old: Date, now: Date) => new Date(Math.max(old.getTime() + 1, now.getTime()));

export class PreviewRollback extends Error {
  constructor(public readonly results: unknown[]) {
    super('preview rollback');
  }
}

export async function lockEmployee(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM public.employees WHERE id = ${id}::uuid FOR UPDATE`;
  const employee = await tx.employees.findFirst({ where: { id, deleted_at: null } });
  if (!employee) throw new NotFoundError('Employee not found');
  return employee;
}

export async function loadLockedMovement(tx: Tx, id: string) {
  const initial = await tx.employee_movements.findFirst({ where: { id, deleted_at: null } });
  if (!initial) throw new NotFoundError('Movement not found');
  const employee = await lockEmployee(tx, initial.employee_id);
  const movement = await tx.employee_movements.findFirst({ where: { id, deleted_at: null } });
  if (!movement) throw new NotFoundError('Movement not found');
  return { employee, movement };
}

export function assertExpectedValues(employee: employees, delta: EmployeeDelta, side: 'before' | 'after') {
  const changed = Object.entries(delta)
    .filter(([key, value]) => !sameFieldValue(key, employee[key as keyof employees], value[side]))
    .map(([key]) => key);
  if (changed.length) {
    throw new ConflictError(`Employee details changed since this movement was prepared (${changed.join(', ')}); review the affected fields`);
  }
}

export function assertRevision(movement: employee_movements, expected: string | undefined) {
  if (!expected || new Date(expected).getTime() !== movement.updated_at.getTime()) {
    throw new ConflictError('Movement changed; reload it before saving');
  }
}

export function reversibleDelta(employee: employees, delta: EmployeeDelta): EmployeeDelta {
  return Object.fromEntries(
    Object.entries(delta).filter(([key, value]) => sameFieldValue(key, employee[key as keyof employees], value.after)),
  ) as EmployeeDelta;
}

function isRowLaterInOrder(row: employee_movements, effectiveDate: Date, original?: employee_movements): boolean {
  if (row.effective_date > effectiveDate) return true;
  if (!original || row.effective_date.getTime() !== effectiveDate.getTime()) return false;
  if (row.created_at > original.created_at) return true;
  return row.created_at.getTime() === original.created_at.getTime() && row.id > original.id;
}

export async function assertNoLaterOverlap(
  tx: Tx,
  employeeId: string,
  delta: EmployeeDelta,
  effectiveDate: Date,
  original?: employee_movements,
  now = new Date(),
) {
  const where: Prisma.employee_movementsWhereInput = {
    employee_id: employeeId,
    deleted_at: null,
    effective_date: { gte: effectiveDate },
  };
  if (original) where.id = { not: original.id };

  const later = await tx.employee_movements.findMany({
    where,
    orderBy: [{ effective_date: 'asc' }, { created_at: 'asc' }, { id: 'asc' }],
  });
  const keys = new Set(Object.keys(delta));
  const todayBoundary = new Date(`${getCambodiaDateStr(now)}T00:00:00Z`);

  for (const row of later) {
    if (row.application_status === 'pending' || row.application_status === 'blocked') continue;
    if (row.effective_date > todayBoundary) continue;
    if (!isRowLaterInOrder(row, effectiveDate, original)) continue;
    const affected = row.application_status === 'applied'
      ? Object.keys(storedDelta(row))
      : Object.keys(snapshotToPatch(row.new_values));
    if (affected.some((key) => keys.has(key))) {
      throw new ConflictError('A later movement affects these fields; create a current correction instead');
    }
  }
}

export async function auditMovement(
  tx: Tx,
  user: AuthenticatedUser,
  movement: employee_movements,
  action: 'created' | 'updated' | 'deleted',
  description: string,
) {
  await tx.audit_logs.create({
    data: {
      module: 'employees',
      action,
      entity_type: 'employee_movement',
      entity_id: movement.id,
      branch_id: movement.branch_id,
      actor_name: user.email || user.id,
      actor_role: user.role || 'Staff',
      description,
    },
  });
}

export function employeeWrite(patch: Record<string, unknown>): Prisma.employeesUncheckedUpdateInput {
  const parsed = parseMovementPatch(patch);
  if ('rate_items' in parsed && parsed.rate_items === null) parsed.rate_items = Prisma.DbNull;
  return parsed as Prisma.employeesUncheckedUpdateInput;
}
