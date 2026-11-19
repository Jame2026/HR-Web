import { Prisma, type employee_movements, type employees } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import type { AuthenticatedUser } from '../../../shared/middleware/auth.middleware.js';
import { cacheService } from '../../../services/cache.service.js';
import { AppError, ConflictError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { getCambodiaDateStr } from '../../../utils/time.js';
import { assertContractDates, assertMovementAccess, resolveJoinReferences, resolveMovementAuthorizer, resolveMovementReferences } from '../policies/movement-access-policy.js';
import { MOVEMENT_FIELDS, buildEmployeeDelta, deltaValues, movementSnapshot, parseMovementPatch, sameFieldValue, snapshotToPatch, type EmployeeDelta, type MovementCreate, type MovementUpdate } from '../policies/movement-patch-policy.js';

type Tx = Prisma.TransactionClient;
const storedDelta = (row: employee_movements): EmployeeDelta => (row.employee_delta ?? {}) as EmployeeDelta;
const day = (date: Date) => date.toISOString().slice(0, 10);
const isJoin = (title: string) => title.trim().toLowerCase() === 'join';
const timestamp = (old: Date, now: Date) => new Date(Math.max(old.getTime() + 1, now.getTime()));

async function lockEmployee(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM public.employees WHERE id = ${id}::uuid FOR UPDATE`;
  const employee = await tx.employees.findFirst({ where: { id, deleted_at: null } });
  if (!employee) throw new NotFoundError('Employee not found');
  return employee;
}

async function loadLockedMovement(tx: Tx, id: string) {
  const initial = await tx.employee_movements.findFirst({ where: { id, deleted_at: null } });
  if (!initial) throw new NotFoundError('Movement not found');
  const employee = await lockEmployee(tx, initial.employee_id);
  const movement = await tx.employee_movements.findFirst({ where: { id, deleted_at: null } });
  if (!movement) throw new NotFoundError('Movement not found');
  return { employee, movement };
}

function assertExpectedValues(employee: employees, delta: EmployeeDelta, side: 'before' | 'after') {
  const changed = Object.entries(delta)
    .filter(([key, value]) => !sameFieldValue(key, employee[key as keyof employees], value[side]))
    .map(([key]) => key);
  if (changed.length) {
    throw new ConflictError(`Employee details changed since this movement was prepared (${changed.join(', ')}); review the affected fields`);
  }
}

function assertRevision(movement: employee_movements, expected: string | undefined) {
  if (!expected || new Date(expected).getTime() !== movement.updated_at.getTime()) throw new ConflictError('Movement changed; reload it before saving');
}


function reversibleDelta(employee: employees, delta: EmployeeDelta): EmployeeDelta {
  return Object.fromEntries(
    Object.entries(delta).filter(([key, value]) => sameFieldValue(key, employee[key as keyof employees], value.after)),
  ) as EmployeeDelta;
}

async function assertNoLaterOverlap(tx: Tx, employeeId: string, delta: EmployeeDelta, effectiveDate: Date, original?: employee_movements, now = new Date()) {
  const later = await tx.employee_movements.findMany({
    where: {
      employee_id: employeeId, deleted_at: null, effective_date: { gte: effectiveDate },
      ...(original ? { id: { not: original.id } } : {}),
    }, orderBy: [{ effective_date: 'asc' }, { created_at: 'asc' }, { id: 'asc' }]
  });
  const keys = new Set(Object.keys(delta));
  for (const row of later) {
    if (row.application_status === 'pending' || row.application_status === 'blocked') continue;
    if (row.effective_date > new Date(`${getCambodiaDateStr()}T00:00:00Z`)) continue;
    const laterInOrder = row.effective_date > effectiveDate || (original && row.effective_date.getTime() === effectiveDate.getTime()
      && (row.created_at > original.created_at || (row.created_at.getTime() === original.created_at.getTime() && row.id > original.id)));
    if (!laterInOrder) continue;
    const affected = row.application_status === 'applied' ? Object.keys(storedDelta(row)) : Object.keys(snapshotToPatch(row.new_values));
    if (affected.some((key) => keys.has(key))) throw new ConflictError('A later movement affects these fields; create a current correction instead');
  }
}

async function audit(tx: Tx, user: AuthenticatedUser, movement: employee_movements, action: 'created' | 'updated' | 'deleted', description: string) {
  await tx.audit_logs.create({
    data: {
      module: 'employees', action, entity_type: 'employee_movement', entity_id: movement.id,
      branch_id: movement.branch_id, actor_name: user.email || user.id, actor_role: user.role || 'Staff', description,
    }
  });
}

function employeeWrite(patch: Record<string, unknown>): Prisma.employeesUncheckedUpdateInput {
  const parsed = parseMovementPatch(patch);
  if ('rate_items' in parsed && parsed.rate_items === null) parsed.rate_items = Prisma.DbNull;
  return parsed as Prisma.employeesUncheckedUpdateInput;
}

export class MovementMutationService {
  constructor(private readonly db = prisma, private readonly clock = () => new Date()) { }

  async create(user: AuthenticatedUser, input: MovementCreate) {
    const now = this.clock();
    const row = await this.db.$transaction(async (tx) => {
      const employee = await lockEmployee(tx, input.employee_id);
      await assertMovementAccess(tx, user, employee, {});
      const join = isJoin(input.title);
      if (join && input.employee_changes !== undefined) throw new ValidationError('Join records cannot change current employee details');
      if (!join && input.employee_changes === undefined) throw new ValidationError('Provide employee_changes for a new movement');
      if (join && await tx.employee_movements.count({ where: { employee_id: employee.id, deleted_at: null } })) throw new ConflictError('Original Join history cannot be reconstructed from current employee details');
      const rawPatch = parseMovementPatch(input.employee_changes ?? {});
      const patch = await resolveMovementReferences(tx, employee, deltaValues(buildEmployeeDelta(employee, rawPatch), 'after'));
      const delta = buildEmployeeDelta(employee, patch);
      const baseline = input.employee_before ?? snapshotToPatch(input.previous_values);
      for (const key of Object.keys(delta)) {
        if (Object.hasOwn(baseline, key) && !sameFieldValue(key, baseline[key], employee[key as keyof employees])) throw new ConflictError('Employee details changed; reload before creating this movement');
      }
      await assertMovementAccess(tx, user, employee, deltaValues(delta, 'after'));
      const effective = new Date(`${input.effective_date}T00:00:00Z`);
      // A recorded change status is applied at once: the employee record always mirrors the latest
      // change status, and the effective date is informational. Scheduled rows therefore start as
      // 'applied' rather than waiting for their date.
      const due = true;
      if (!join && due) await assertNoLaterOverlap(tx, employee.id, delta, effective);
      const target = { ...employee, ...patch };
      const movement = await tx.employee_movements.create({
        data: {
          employee_id: employee.id, movement_type: input.movement_type, title: input.title,
          effective_date: effective, remarks: input.remarks, document_url: input.document_url, document_name: input.document_name,
          branch_id: employee.branch_id, created_by: user.id, created_by_name: user.email || user.id,
          previous_values: join ? {} : movementSnapshot(employee),
          // A Join record must always carry its joining date: callers send a partial snapshot,
          // and `?? {}` would drop the only known value.
          new_values: join
            ? ({ join_date: day(employee.join_date), ...(input.new_values ?? {}) }) as Prisma.InputJsonObject
            : movementSnapshot(target, input.new_values),
          ...(join ? {} : { employee_delta: delta as Prisma.InputJsonObject, application_status: due ? 'applied' : 'pending', applied_at: due ? now : null, authorized_by: user.id }),
          created_at: now, updated_at: now,
        }
      });
      if (!join && due && Object.keys(delta).length) await tx.employees.update({ where: { id: employee.id }, data: employeeWrite(deltaValues(delta, 'after')) });
      await audit(tx, user, movement, 'created', join ? 'Recorded original joining date' : due ? 'Created and applied employee movement' : 'Scheduled employee movement');
      return movement;
    });
    cacheService.invalidatePrefix('http:');
    return row;
  }

  async update(user: AuthenticatedUser, id: string, input: MovementUpdate) {
    const now = this.clock();
    const row = await this.db.$transaction(async (tx) => {
      const { employee, movement } = await loadLockedMovement(tx, id);
      await assertMovementAccess(tx, user, employee, {});
      assertRevision(movement, input.expected_updated_at);
      const { employee_changes: changes, expected_updated_at: _expected, ...metadata } = input;
      if (isJoin(movement.title) || (input.title && isJoin(input.title))) {

        const effectiveDate = input.effective_date ? new Date(`${input.effective_date}T00:00:00Z`) : movement.effective_date;
        const snapshot = {
          ...((movement.new_values ?? {}) as Record<string, unknown>),
          ...((input.new_values ?? {}) as Record<string, unknown>),
          join_date: day(effectiveDate),
        };
        const siblings = await tx.employee_movements.findMany({
          where: { employee_id: employee.id, deleted_at: null, id: { not: movement.id } },
          select: { title: true },
        });
        const changeStatusCount = siblings.filter((row) => !isJoin(row.title ?? '')).length;
        // Only writable employee columns are corrections; display aliases stay history-only.
        const corrected: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(changes ?? {})) {
          if (!MOVEMENT_FIELDS.has(key)) continue;
          corrected[key] = value === '' ? null : value;
        }
        // Invalid values must reach the user instead of being silently dropped from the employee row.
        const patch = parseMovementPatch(corrected);
        // Resolve picked references so ids and labels stay consistent (a label without its id
        // would leave the employee half-moved).
        if (Object.keys(patch).length) await resolveJoinReferences(tx, employee, patch);
        // Date rules apply only when the correction itself touches contract dates, so a stray
        // historical date pair never blocks an unrelated fix and a bad pair is still rejected.
        if ('contract_effective_date' in patch || 'contract_end_date' in patch) assertContractDates(employee, patch);
        const propagates = changeStatusCount === 0 && Object.keys(patch).length > 0;
        if (propagates) {
          const startFollowsJoin = !employee.start_date || day(employee.start_date) === day(movement.effective_date);
          await tx.employees.update({
            where: { id: employee.id }, data: {
              ...employeeWrite(patch),
              join_date: effectiveDate,
              ...(startFollowsJoin ? { start_date: effectiveDate } : {}),
            }
          });
        }
        const storedSnapshot = { ...snapshot, ...patch, join_date: day(effectiveDate) };
        // Title and movement type identify the record as the joining history; a correction never renames it.
        const { title: _title, movement_type: _type, ...joinMetadata } = metadata;
        const correctedJoin = await tx.employee_movements.update({
          where: { id }, data: {
            ...joinMetadata, title: movement.title, movement_type: movement.movement_type,
            effective_date: effectiveDate,
            new_values: storedSnapshot as Prisma.InputJsonObject,
            updated_at: timestamp(movement.updated_at, now),
          } as Prisma.employee_movementsUncheckedUpdateInput
        });
        await audit(tx, user, correctedJoin, 'updated', propagates
          ? 'Corrected original joining details and employee joining info'
          : 'Corrected original joining history only; employee details already owned by a change status');
        return correctedJoin;
      }
      const common = { ...metadata, effective_date: input.effective_date ? new Date(`${input.effective_date}T00:00:00Z`) : movement.effective_date, updated_at: timestamp(movement.updated_at, now) };
      if (!movement.application_status) {
        if (changes !== undefined) throw new ConflictError('Legacy movements are history-only; preview employee corrections first');
        const updated = await tx.employee_movements.update({ where: { id }, data: common as Prisma.employee_movementsUncheckedUpdateInput });
        await audit(tx, user, updated, 'updated', 'Updated legacy movement history only');
        return updated;
      }
      const oldDelta = storedDelta(movement);
      if (movement.application_status === 'applied') {
        assertExpectedValues(employee, oldDelta, 'after');
        await assertNoLaterOverlap(tx, employee.id, oldDelta, movement.effective_date, movement);
      }
      const base = { ...employee, ...(movement.application_status === 'blocked' ? {} : deltaValues(oldDelta, 'before')) } as employees;
      const intended = { ...deltaValues(oldDelta, 'after'), ...(changes ?? {}) };
      const patch = await resolveMovementReferences(tx, base, parseMovementPatch(intended));
      const delta = buildEmployeeDelta(base, patch);
      // Edits apply at once as well, so an edited change status still drives the employee record.
      const due = true;
      if (due) await assertNoLaterOverlap(tx, employee.id, delta, common.effective_date, movement);
      if (movement.application_status !== 'applied' && due) assertExpectedValues(employee, delta, 'before');
      const target = { ...base, ...patch };
      const currentTarget = due ? target : movement.application_status === 'applied' ? base : employee;
      const currentDelta = buildEmployeeDelta(employee, Object.fromEntries([...new Set([...Object.keys(oldDelta), ...Object.keys(delta)])].map((key) => [key, currentTarget[key as keyof employees]])));
      await assertMovementAccess(tx, user, employee, due ? deltaValues(currentDelta, 'after') : { ...deltaValues(delta, 'after'), ...deltaValues(currentDelta, 'after') });
      if (Object.keys(currentDelta).length) {
        await resolveMovementReferences(tx, employee, parseMovementPatch(deltaValues(currentDelta, 'after')));
        await tx.employees.update({ where: { id: employee.id }, data: employeeWrite(deltaValues(currentDelta, 'after')) });
      }
      const updated = await tx.employee_movements.update({
        where: { id }, data: {
          ...common, employee_delta: delta as Prisma.InputJsonObject, application_status: due ? 'applied' : 'pending', application_error: null,
          applied_at: due ? now : null, authorized_by: user.id,
          previous_values: movementSnapshot(base), new_values: movementSnapshot(target, input.new_values),
        } as Prisma.employee_movementsUncheckedUpdateInput
      });
      await audit(tx, user, updated, 'updated', due ? 'Updated and applied employee movement' : 'Updated scheduled employee movement');
      return updated;
    });
    cacheService.invalidatePrefix('http:');
    return row;
  }

  async remove(user: AuthenticatedUser, id: string, expected?: string) {
    const row = await this.db.$transaction(async (tx) => {
      const { employee, movement } = await loadLockedMovement(tx, id);
      await assertMovementAccess(tx, user, employee, {});
      if (isJoin(movement.title)) throw new ConflictError('Original Join history cannot be deleted');
      if (movement.application_status) assertRevision(movement, expected);
      const delta = storedDelta(movement);
      let keptFields: string[] = [];
      if (movement.application_status === 'applied') {

        const reverse: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(reversibleDelta(employee, delta))) {
          try {

            parseMovementPatch({ [key]: value.before });
            reverse[key] = value.before;
          } catch {

          }
        }
        const reversibleFields = Object.keys(reverse);
        keptFields = Object.keys(delta).filter((key) => !reversibleFields.includes(key));
        if (reversibleFields.length) {
          const reversible = Object.fromEntries(reversibleFields.map((key) => [key, delta[key]]));
          await assertNoLaterOverlap(tx, employee.id, reversible, movement.effective_date, movement);
          await assertMovementAccess(tx, user, employee, reverse);
          await resolveMovementReferences(tx, employee, reverse);
          await tx.employees.update({ where: { id: employee.id }, data: employeeWrite(reverse) });
        }
      } else if (movement.application_status) await assertMovementAccess(tx, user, employee, deltaValues(delta, 'after'));
      const removed = await tx.employee_movements.update({ where: { id }, data: { deleted_at: this.clock(), updated_at: timestamp(movement.updated_at, this.clock()) } });
      const description = movement.application_status === 'applied'
        ? `Deleted and reversed latest employee movement${keptFields.length ? ` (kept ${keptFields.length} field(s) edited after this record: ${keptFields.join(', ')})` : ''}`
        : 'Deleted employee movement history';
      await audit(tx, user, removed, 'deleted', description);
      return removed;
    });
    cacheService.invalidatePrefix('http:');
    return row;
  }

  /**
   * Applies a pending movement. `force` ignores the effective date, which is how a change status
   * recorded before the apply-on-create rule can be brought in line with it.
   */
  async applyScheduled(id: string, now = this.clock(), options: { force?: boolean } = {}) {
    const upcoming = (date: Date) => !options.force && day(date) > getCambodiaDateStr(now);
    const result = await this.db.$transaction(async (tx) => {
      const initial = await tx.employee_movements.findFirst({ where: { id, deleted_at: null, application_status: 'pending' } });
      if (!initial || upcoming(initial.effective_date)) return false;
      await tx.$queryRaw`SELECT id FROM public.employees WHERE id = ${initial.employee_id}::uuid FOR UPDATE`;
      const movement = await tx.employee_movements.findFirst({ where: { id, deleted_at: null, application_status: 'pending' } });
      if (!movement || upcoming(movement.effective_date)) return false;
      let user: AuthenticatedUser;
      let employee: employees;
      let patch: Record<string, unknown>;
      try {
        user = await resolveMovementAuthorizer(tx, movement.authorized_by, now);
        const found = await tx.employees.findFirst({ where: { id: movement.employee_id, deleted_at: null } });
        if (!found) throw new NotFoundError('Employee not found');
        employee = found;
        const delta = storedDelta(movement);
        assertExpectedValues(employee, delta, 'before');
        patch = parseMovementPatch(deltaValues(delta, 'after'));
        await assertMovementAccess(tx, user, employee, patch);
        await resolveMovementReferences(tx, employee, patch);
        await assertNoLaterOverlap(tx, employee.id, delta, movement.effective_date, movement);
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        const blocked = await tx.employee_movements.update({ where: { id }, data: { application_status: 'blocked', application_error: error.message, updated_at: timestamp(movement.updated_at, now) } });
        await audit(tx, { id: movement.authorized_by || 'Unavailable' }, blocked, 'updated', 'Blocked scheduled employee movement; review required');
        return true;
      }
      if (Object.keys(patch).length) await tx.employees.update({ where: { id: employee.id }, data: employeeWrite(patch) });
      const applied = await tx.employee_movements.update({
        where: { id }, data: {
          application_status: 'applied', application_error: null, applied_at: now, updated_at: timestamp(movement.updated_at, now),
          previous_values: movementSnapshot(employee), new_values: movementSnapshot({ ...employee, ...patch }),
        }
      });
      await audit(tx, user, applied, 'updated', 'Applied scheduled employee movement');
      return true;
    });
    if (result) cacheService.invalidatePrefix('http:');
    return result;
  }
}

export const movementMutationService = new MovementMutationService();
