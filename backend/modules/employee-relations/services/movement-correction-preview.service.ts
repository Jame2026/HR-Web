import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, getModuleAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { AppError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { getCambodiaDateStr } from '../../../utils/time.js';
import { PAYROLL_FIELDS } from '../../employees/policies/employee-update-policy.js';
import { MOVEMENT_FIELDS, normalizeValue, parseMovementPatch, sameFieldValue, snapshotToPatch } from '../policies/movement-patch-policy.js';

type Reason = 'missing_previous_value' | 'current_value_unexpected' | 'contradictory_aliases'
  | 'missing_or_ambiguous_id' | 'invalid_snapshot_value' | 'incomplete_history' | 'movement_not_applied';
type SnapshotField = { value: unknown; valid: boolean; reasons: Set<Reason> };
type Movement = {
  id: string;
  employee_id: string;
  effective_date: Date;
  created_at: Date;
  deleted_at: Date | null;
  branch_id: string | null;
  movement_type: string;
  previous_values: unknown;
  new_values: unknown;
  application_status: string | null;
};
type Candidate = {
  before?: SnapshotField;
  after: SnapshotField;
  movement: Movement;
  reasons: Set<Reason>;
};
const REFERENCE_PAIRS: Record<string, string> = {
  bu_full_name: 'branch_id', site: 'default_work_location_id',
  line_manager: 'reports_to', head_of_department: 'head_of_department_id',
};

function isSnapshot(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function canManage(access: ModuleAccess, employeeId: string, branchId: string | null): boolean {
  try {
    assertRecordAccess(access, { employeeId, branchId }, { allowOwn: false });
    return true;
  } catch (error) {
    if (error instanceof ForbiddenError) return false;
    throw error;
  }
}

/** Inspect aliases separately: snapshotToPatch's first alias is not proof that aliases agree. */
function readSnapshot(snapshot: unknown, fields: Set<string>): Map<string, SnapshotField> {
  const result = new Map<string, SnapshotField>();
  if (!isSnapshot(snapshot)) return result;
  const sources = new Map<string, unknown[]>();
  for (const [alias, value] of Object.entries(snapshot)) {
    for (const key of Object.keys(snapshotToPatch({ [alias]: value }))) {
      if (fields.has(key)) sources.set(key, [...(sources.get(key) || []), value]);
    }
  }
  for (const [key, preferred] of Object.entries(snapshotToPatch(snapshot))) {
    if (!fields.has(key)) continue;
    const reasons = new Set<Reason>();
    const parse = (value: unknown) => {
      try {
        return { value: parseMovementPatch({ [key]: value })[key], valid: true };
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error;
        reasons.add('invalid_snapshot_value');
        // Never return malformed objects or raw validation details from legacy JSON.
        return { value: null, valid: false };
      }
    };
    const chosen = parse(preferred);
    for (const source of sources.get(key) || []) {
      const other = parse(source);
      if (!chosen.valid || !other.valid || !sameFieldValue(key, chosen.value, other.value)) {
        if ((sources.get(key)?.length || 0) > 1) reasons.add('contradictory_aliases');
      }
    }
    result.set(key, { ...chosen, reasons });
  }
  return result;
}

function historyBranches(movement: Movement, currentBranch: string | null): (string | null)[] {
  const branches = [movement.branch_id || currentBranch];
  for (const snapshot of [movement.previous_values, movement.new_values]) {
    const patch = snapshotToPatch(snapshot);
    if (Object.hasOwn(patch, 'branch_id')) {
      // An invalid/empty branch cannot establish access for a branch-scoped caller.
      branches.push(z.uuid().safeParse(patch.branch_id).success ? patch.branch_id as string : null);
    }
  }
  return branches;
}

async function referenceExists(key: string, id: string, branchId: string | null, employeeId: string, access: ModuleAccess): Promise<boolean> {
  if (key === 'branch_id') {
    if (!canManage(access, employeeId, id)) return false;
    return Boolean(await prisma.branches.findFirst({ where: { id, deleted_at: null }, select: { id: true } }));
  }
  if (key === 'default_work_location_id') {
    // A site ID without a known branch is not a complete destination.
    if (!branchId) return false;
    return Boolean(await prisma.work_locations.findFirst({ where: { id, branch_id: branchId, deleted_at: null }, select: { id: true } }));
  }
  if (id === employeeId) return false;
  const manager = await prisma.employees.findFirst({
    where: { id, deleted_at: null, ...(access.branchId ? { branch_id: access.branchId } : {}) },
    select: { id: true, branch_id: true },
  });
  return Boolean(manager && canManage(access, manager.id, manager.branch_id));
}

async function referenceReasons(after: Map<string, SnapshotField>, changed: Set<string>, employeeId: string, currentBranch: string | null, access: ModuleAccess) {
  const ambiguous = new Set<string>();
  const branch = after.get('branch_id');
  const branchId = branch ? (branch.valid && typeof branch.value === 'string' ? branch.value : null) : currentBranch;
  for (const [label, key] of Object.entries(REFERENCE_PAIRS)) {
    if (!changed.has(label) && !changed.has(key)) continue;
    const id = after.get(key);
    const name = after.get(label);
    // A display name (including a cleared name) must never be resolved by name lookup.
    let valid = Boolean(id?.valid && !id.reasons.size);
    if (valid && id!.value === null) valid = !name || (name.valid && name.value === null);
    else if (valid) {
      // A new label with an unchanged prefilled ID could be a stale selector, not a new identity.
      valid = !(changed.has(label) && !changed.has(key))
        && typeof id!.value === 'string' && await referenceExists(key, id!.value, branchId, employeeId, access);
    }
    if (!valid) { ambiguous.add(label); ambiguous.add(key); }
  }
  return ambiguous;
}

/** Query-only evidence for separate review, never an executable employee patch. */
export async function previewMovementCorrections(req: Request, employeeId: string) {
  try {
    return await buildPreview(req, employeeId);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Unable to preview movement corrections', 500);
  }
}

async function buildPreview(req: Request, employeeId: string) {
  if (!z.uuid().safeParse(employeeId).success) throw new ValidationError('Invalid employee ID');
  const access = await getModuleAccess(req, 'employees');
  if (!access.hasModule) throw new ForbiddenError('Employee management access is required');
  const target = await prisma.employees.findFirst({
    where: { id: employeeId, deleted_at: null }, select: { id: true, branch_id: true },
  });
  if (!target) throw new NotFoundError('Employee not found');
  assertRecordAccess(access, { employeeId: target.id, branchId: target.branch_id }, { allowOwn: false });
  const payroll = await getModuleAccess(req, 'payroll');
  const today = getCambodiaDateStr();
  const movements: Movement[] = await prisma.employee_movements.findMany({
    where: { employee_id: employeeId, deleted_at: null, effective_date: { lte: new Date(`${today}T00:00:00.000Z`) } },
    select: {
      id: true, employee_id: true, effective_date: true, created_at: true, deleted_at: true,
      branch_id: true, movement_type: true, previous_values: true, new_values: true, application_status: true,
    },
    orderBy: [{ effective_date: 'asc' }, { created_at: 'asc' }, { id: 'asc' }],
  });
  // Keep the date-only comparison in Cambodia business time, including today's movements.
  const due = movements.filter(row => row.employee_id === employeeId && row.deleted_at === null
    && row.effective_date.toISOString().slice(0, 10) <= today)
    .sort((left, right) => left.effective_date.getTime() - right.effective_date.getTime()
      || left.created_at.getTime() - right.created_at.getTime() || left.id.localeCompare(right.id));
  const history = due.filter(row => historyBranches(row, target.branch_id).every(branch => canManage(access, employeeId, branch)));
  // All disclosed pay evidence, not just the employee's current branch, must be authorized.
  const showPay = canManage(payroll, employeeId, target.branch_id)
    && due.every(row => historyBranches(row, target.branch_id).every(branch => canManage(payroll, employeeId, branch)));
  const fields = new Set([...MOVEMENT_FIELDS].filter(key => showPay || !PAYROLL_FIELDS.has(key)));
  const employee = await prisma.employees.findFirst({
    where: { id: employeeId, branch_id: target.branch_id, deleted_at: null },
    select: Object.fromEntries([...fields].map(key => [key, true])) as Prisma.employeesSelect,
  });
  if (!employee) throw new NotFoundError('Employee not found');
  const current = employee as Record<string, unknown>;
  const uncertainty = new Set<Reason>();
  if (!history.length || history.length !== due.length) uncertainty.add('incomplete_history');
  const candidates = new Map<string, Candidate>();
  const observed = new Map<string, SnapshotField>();
  for (const movement of history) {
    if (!isSnapshot(movement.previous_values) || !isSnapshot(movement.new_values)
      || !Object.keys(snapshotToPatch(movement.new_values)).length) uncertainty.add('incomplete_history');
    const before = readSnapshot(movement.previous_values, fields);
    const after = readSnapshot(movement.new_values, fields);
    // Join is evidence of the original baseline, never a correction back to joining values.
    if (movement.movement_type.trim().toLowerCase() === 'join') {
      if (observed.size) uncertainty.add('incomplete_history');
      else for (const [key, value] of after) observed.set(key, value);
      continue;
    }
    const changed = new Set([...after].filter(([key, value]) => {
      const old = before.get(key);
      return !old || !old.valid || !value.valid || old.reasons.size || value.reasons.size
        || !sameFieldValue(key, old.value, value.value);
    }).map(([key]) => key));
    const ambiguous = await referenceReasons(after, changed, employeeId, target.branch_id, access);
    for (const [key, value] of after) {
      const old = before.get(key);
      const prior = observed.get(key);
      const previous = candidates.get(key);
      const gap = Boolean(prior && old && (!prior.valid || !old.valid || !sameFieldValue(key, prior.value, old.value)));
      if (gap) {
        uncertainty.add('incomplete_history');
        previous?.reasons.add('incomplete_history');
      }
      if (!changed.has(key)) {
        if (!prior) observed.set(key, value);
        continue;
      }
      const reasons = new Set<Reason>([...(previous?.reasons || []), ...(prior?.reasons || []), ...(old?.reasons || []), ...value.reasons]);
      if (!old) reasons.add('missing_previous_value');
      if (!old || !old.valid || gap) reasons.add('incomplete_history');
      if (ambiguous.has(key)) reasons.add('missing_or_ambiguous_id');
      if (movement.application_status && movement.application_status !== 'applied') reasons.add('movement_not_applied');
      candidates.set(key, { before: old, after: value, movement, reasons });
      observed.set(key, value);
    }
  }
  const differences: {
    field: string; current: Prisma.JsonValue; proposed: Prisma.JsonValue; source_movement_id: string;
    effective_date: string; uncertainty_reasons: Reason[];
  }[] = [];
  for (const key of fields) {
    const candidate = candidates.get(key);
    if (!candidate) continue;
    const { before, after, movement, reasons } = candidate;
    if (after.valid && sameFieldValue(key, current[key], after.value) && !reasons.size) continue;
    if (after.valid && !sameFieldValue(key, current[key], after.value)
      && before?.valid && !sameFieldValue(key, current[key], before.value)) reasons.add('current_value_unexpected');
    for (const reason of uncertainty) reasons.add(reason);
    // An unresolved alias/reference may still need review even when the preferred value matches.
    differences.push({
      field: key, current: normalizeValue(current[key]), proposed: normalizeValue(after.value),
      source_movement_id: movement.id, effective_date: movement.effective_date.toISOString().slice(0, 10),
      uncertainty_reasons: [...reasons].sort(),
    });
  }
  return { employee_id: employeeId, readOnly: true as const, differences, uncertainty_reasons: [...uncertainty].sort() };
}
