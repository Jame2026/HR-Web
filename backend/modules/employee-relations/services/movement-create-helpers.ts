import { Prisma, type employee_movements, type employees } from '@prisma/client';
import type { AuthenticatedUser } from '../../../shared/middleware/auth.middleware.js';
import { AppError, ConflictError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { getCambodiaDateStr } from '../../../utils/time.js';
import { assertMovementAccess, resolveMovementAuthorizer, resolveMovementReferences, type MovementAccessCache } from '../policies/movement-access-policy.js';
import { buildEmployeeDelta, deltaValues, movementSnapshot, parseMovementPatch, sameFieldValue, snapshotToPatch, type MovementCreate } from '../policies/movement-patch-policy.js';
import {
  assertExpectedValues,
  assertNoLaterOverlap,
  auditMovement,
  day,
  employeeWrite,
  isJoin,
  lockEmployee,
  storedDelta,
  timestamp,
  type Tx,
} from './movement-mutation-helpers.js';

export async function prepareCreateMovement(tx: Tx, user: AuthenticatedUser, input: MovementCreate, now: Date, accessCache?: MovementAccessCache) {
  const employee = await lockEmployee(tx, input.employee_id);
  await assertMovementAccess(tx, user, employee, {}, accessCache);
  const join = isJoin(input.title);
  if (join && input.employee_changes !== undefined) throw new ValidationError('Join records cannot change current employee details');
  if (!join && input.employee_changes === undefined) throw new ValidationError('Provide employee_changes for a new movement');
  if (join && await tx.employee_movements.count({ where: { employee_id: employee.id, deleted_at: null } })) {
    throw new ConflictError('Original Join history cannot be reconstructed from current employee details');
  }

  const rawPatch = parseMovementPatch(input.employee_changes ?? {});
  const patch = await resolveMovementReferences(tx, employee, deltaValues(buildEmployeeDelta(employee, rawPatch), 'after'));
  const delta = buildEmployeeDelta(employee, patch);
  const baseline = input.employee_before ?? snapshotToPatch(input.previous_values);
  for (const key of Object.keys(delta)) {
    if (Object.hasOwn(baseline, key) && !sameFieldValue(key, baseline[key], employee[key as keyof employees])) {
      throw new ConflictError('Employee details changed; reload before creating this movement');
    }
  }
  await assertMovementAccess(tx, user, employee, deltaValues(delta, 'after'), accessCache);

  const effective = new Date(`${input.effective_date}T00:00:00Z`);
  const due = input.effective_date <= getCambodiaDateStr(now);
  if (!join && due) await assertNoLaterOverlap(tx, employee.id, delta, effective, undefined, now);
  return { employee, join, patch, delta, effective, due };
}

export async function writeCreateMovement(
  tx: Tx,
  user: AuthenticatedUser,
  input: MovementCreate,
  now: Date,
  prepared: Awaited<ReturnType<typeof prepareCreateMovement>>,
) {
  const { employee, join, patch, delta, effective, due } = prepared;
  const target = { ...employee, ...patch };
  const trackingFields = {
    employee_delta: delta as Prisma.InputJsonObject,
    application_status: due ? 'applied' : 'pending',
    applied_at: due ? now : null,
    authorized_by: user.id,
  };
  const statusFields = join ? undefined : trackingFields;
  const newValues = join
    ? ({ join_date: day(employee.join_date), ...input.new_values } as Prisma.InputJsonObject)
    : movementSnapshot(target, input.new_values);

  const movement = await tx.employee_movements.create({
    data: {
      employee_id: employee.id,
      movement_type: input.movement_type,
      title: input.title,
      effective_date: effective,
      remarks: input.remarks,
      document_url: input.document_url,
      document_name: input.document_name,
      branch_id: employee.branch_id,
      created_by: user.id,
      created_by_name: user.email || user.id,
      previous_values: join ? {} : movementSnapshot(employee),
      new_values: newValues,
      ...statusFields,
      created_at: now,
      updated_at: now,
    },
  });
  if (!join && due && Object.keys(delta).length) {
    await tx.employees.update({ where: { id: employee.id }, data: employeeWrite(deltaValues(delta, 'after')) });
  }
  const movementActionDescription = due
    ? 'Created and applied employee movement'
    : 'Scheduled employee movement';
  const auditDescription = join ? 'Recorded original joining date' : movementActionDescription;
  await auditMovement(tx, user, movement, 'created', auditDescription);
  return movement;
}

export async function prepareScheduledApply(tx: Tx, movement: employee_movements, now: Date) {
  try {
    const user = await resolveMovementAuthorizer(tx, movement.authorized_by, now);
    const employee = await tx.employees.findFirst({ where: { id: movement.employee_id, deleted_at: null } });
    if (!employee) throw new NotFoundError('Employee not found');
    const delta = storedDelta(movement);
    assertExpectedValues(employee, delta, 'before');
    const patch = parseMovementPatch(deltaValues(delta, 'after'));
    await assertMovementAccess(tx, user, employee, patch);
    await resolveMovementReferences(tx, employee, patch);
    await assertNoLaterOverlap(tx, employee.id, delta, movement.effective_date, movement, now);
    return { user, employee, patch };
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    const blocked = await tx.employee_movements.update({
      where: { id: movement.id },
      data: { application_status: 'blocked', application_error: error.message, updated_at: timestamp(movement.updated_at, now) },
    });
    await auditMovement(tx, { id: movement.authorized_by || 'Unavailable' }, blocked, 'updated', 'Blocked scheduled employee movement; review required');
    return null;
  }
}
