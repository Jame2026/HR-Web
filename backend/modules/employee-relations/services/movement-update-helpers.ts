import { Prisma, type employee_movements, type employees } from '@prisma/client';
import type { AuthenticatedUser } from '../../../shared/middleware/auth.middleware.js';
import { getCambodiaDateStr } from '../../../utils/time.js';
import { assertContractDates, assertMovementAccess, resolveJoinReferences, resolveMovementReferences } from '../policies/movement-access-policy.js';
import { MOVEMENT_FIELDS, buildEmployeeDelta, deltaValues, movementSnapshot, parseMovementPatch, type EmployeeDelta, type MovementUpdate } from '../policies/movement-patch-policy.js';
import {
  assertExpectedValues,
  assertNoLaterOverlap,
  auditMovement,
  day,
  employeeWrite,
  isJoin,
  reversibleDelta,
  storedDelta,
  timestamp,
  type Tx,
} from './movement-mutation-helpers.js';

interface MovementBaseContext {
  user: AuthenticatedUser;
  employee: employees;
  movement: employee_movements;
}

export interface JoinUpdateContext extends MovementBaseContext {
  input: MovementUpdate;
  changes: Record<string, unknown> | undefined;
  metadata: Record<string, unknown>;
  now: Date;
}

export interface TrackedUpdateContext extends MovementBaseContext {
  input: MovementUpdate;
  changes: Record<string, unknown> | undefined;
  common: Record<string, unknown> & { effective_date: Date; updated_at: Date };
  now: Date;
}

export interface ReverseMovementContext extends MovementBaseContext {
  delta: EmployeeDelta;
}

function extractJoinPatch(changes: Record<string, unknown> | undefined) {
  const corrected: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(changes ?? {})) {
    if (!MOVEMENT_FIELDS.has(key)) continue;
    corrected[key] = value === '' ? null : value;
  }
  return parseMovementPatch(corrected);
}

export async function updateJoinMovement(tx: Tx, ctx: JoinUpdateContext) {
  const { user, employee, movement, input, changes, metadata, now } = ctx;
  const effectiveDate = input.effective_date ? new Date(`${input.effective_date}T00:00:00Z`) : movement.effective_date;
  const snapshot = {
    ...(movement.new_values as Record<string, unknown>),
    ...(input.new_values as Record<string, unknown>),
    join_date: day(effectiveDate),
  };
  const siblings = await tx.employee_movements.findMany({
    where: { employee_id: employee.id, deleted_at: null, id: { not: movement.id } },
    select: { title: true },
  });
  const changeStatusCount = siblings.filter((row) => !isJoin(row.title ?? '')).length;
  const patch = extractJoinPatch(changes);
  if (Object.keys(patch).length) await resolveJoinReferences(tx, employee, patch);
  if ('contract_effective_date' in patch || 'contract_end_date' in patch) assertContractDates(employee, patch);

  const propagates = changeStatusCount === 0 && Object.keys(patch).length > 0;
  if (propagates) {
    const startFollowsJoin = !employee.start_date || day(employee.start_date) === day(movement.effective_date);
    const employeeData: Prisma.employeesUncheckedUpdateInput = {
      ...employeeWrite(patch),
      join_date: effectiveDate,
    };
    if (startFollowsJoin) employeeData.start_date = effectiveDate;
    await tx.employees.update({ where: { id: employee.id }, data: employeeData });
  }

  const storedSnapshot = { ...snapshot, ...patch, join_date: day(effectiveDate) };
  const { title: _title, movement_type: _type, ...joinMetadata } = metadata;
  const correctedJoin = await tx.employee_movements.update({
    where: { id: movement.id },
    data: {
      ...joinMetadata,
      title: movement.title,
      movement_type: movement.movement_type,
      effective_date: effectiveDate,
      new_values: storedSnapshot as Prisma.InputJsonObject,
      updated_at: timestamp(movement.updated_at, now),
    } as Prisma.employee_movementsUncheckedUpdateInput,
  });
  await auditMovement(
    tx,
    user,
    correctedJoin,
    'updated',
    propagates
      ? 'Corrected original joining details and employee joining info'
      : 'Corrected original joining history only; employee details already owned by a change status',
  );
  return correctedJoin;
}

export async function updateTrackedMovement(tx: Tx, ctx: TrackedUpdateContext) {
  const { user, employee, movement, input, changes, common, now } = ctx;
  const oldDelta = storedDelta(movement);
  if (movement.application_status === 'applied') {
    assertExpectedValues(employee, oldDelta, 'after');
    await assertNoLaterOverlap(tx, employee.id, oldDelta, movement.effective_date, movement, now);
  }
  const beforeDelta = movement.application_status === 'blocked' ? undefined : deltaValues(oldDelta, 'before');
  const base = { ...employee, ...beforeDelta } as employees;
  const intended = { ...deltaValues(oldDelta, 'after'), ...changes };
  const patch = await resolveMovementReferences(tx, base, parseMovementPatch(intended));
  const delta = buildEmployeeDelta(base, patch);
  const due = day(common.effective_date) <= getCambodiaDateStr(now);
  if (due) await assertNoLaterOverlap(tx, employee.id, delta, common.effective_date, movement, now);
  if (movement.application_status !== 'applied' && due) assertExpectedValues(employee, delta, 'before');

  const target = { ...base, ...patch };
  const fallbackTarget = movement.application_status === 'applied' ? base : employee;
  const currentTarget = due ? target : fallbackTarget;
  const allKeys = [...new Set([...Object.keys(oldDelta), ...Object.keys(delta)])];
  const currentDelta = buildEmployeeDelta(
    employee,
    Object.fromEntries(allKeys.map((key) => [key, currentTarget[key as keyof employees]])),
  );
  const accessPatch = due
    ? deltaValues(currentDelta, 'after')
    : { ...deltaValues(delta, 'after'), ...deltaValues(currentDelta, 'after') };
  await assertMovementAccess(tx, user, employee, accessPatch);

  if (Object.keys(currentDelta).length) {
    await resolveMovementReferences(tx, employee, parseMovementPatch(deltaValues(currentDelta, 'after')));
    await tx.employees.update({ where: { id: employee.id }, data: employeeWrite(deltaValues(currentDelta, 'after')) });
  }

  const updated = await tx.employee_movements.update({
    where: { id: movement.id },
    data: {
      ...common,
      employee_delta: delta as Prisma.InputJsonObject,
      application_status: due ? 'applied' : 'pending',
      application_error: null,
      applied_at: due ? now : null,
      authorized_by: user.id,
      previous_values: movementSnapshot(base),
      new_values: movementSnapshot(target, input.new_values),
    } as Prisma.employee_movementsUncheckedUpdateInput,
  });
  await auditMovement(tx, user, updated, 'updated', due ? 'Updated and applied employee movement' : 'Updated scheduled employee movement');
  return updated;
}

export async function reverseAppliedMovement(tx: Tx, ctx: ReverseMovementContext): Promise<string[]> {
  const { user, employee, movement, delta } = ctx;
  const reverse: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(reversibleDelta(employee, delta))) {
    try {
      parseMovementPatch({ [key]: value.before });
      reverse[key] = value.before;
    } catch {
      // Skip fields whose historical before-value fails current validation.
    }
  }
  const reversibleFields = Object.keys(reverse);
  const keptFields = Object.keys(delta).filter((key) => !reversibleFields.includes(key));
  if (reversibleFields.length) {
    const reversible = Object.fromEntries(reversibleFields.map((key) => [key, delta[key]]));
    await assertNoLaterOverlap(tx, employee.id, reversible, movement.effective_date, movement);
    await assertMovementAccess(tx, user, employee, reverse);
    await resolveMovementReferences(tx, employee, reverse);
    await tx.employees.update({ where: { id: employee.id }, data: employeeWrite(reverse) });
  }
  return keptFields;
}
