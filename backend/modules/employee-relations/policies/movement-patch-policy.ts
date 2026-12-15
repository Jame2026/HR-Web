import { Prisma } from '@prisma/client';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { parseEmployeePatch } from '../../employees/policies/employee-update-policy.js';
import { ValidationError } from '../../../utils/http-error.js';

export const MOVEMENT_FIELDS = new Set([
  'status', 'branch_id', 'bu_full_name', 'site', 'default_work_location_id', 'division', 'department',
  'position', 'role', 'employment_type', 'employee_level', 'reports_to', 'line_manager',
  'head_of_department', 'head_of_department_id', 'contract_type', 'contract_effective_date',
  'contract_end_date', 'contract_remark', 'basic_salary', 'contract_rate', 'contract_rate_currency',
  'contract_rate_frequency', 'contract_rate_after', 'contract_rate_after_currency',
  'contract_rate_after_frequency', 'payroll_structure', 'rate_items', 'annual_leave_days',
]);
const UUID_FIELDS = new Set(['branch_id', 'default_work_location_id', 'reports_to', 'head_of_department_id']);
const NUMBER_FIELDS = new Set(['basic_salary', 'contract_rate', 'contract_rate_after', 'annual_leave_days']);
const DATE_FIELDS = new Set(['contract_effective_date', 'contract_end_date']);
export const movementDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Invalid calendar date');
const jsonObject = z.record(z.string(), z.unknown()).refine((value) => Buffer.byteLength(JSON.stringify(value)) <= 500_000, 'Snapshot is too large');
const metadata = z.object({
  movement_type: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(500),
  effective_date: movementDate,
  previous_values: jsonObject.optional(),
  new_values: jsonObject.optional(),
  remarks: z.string().max(20_000).nullable().optional(),
  document_url: z.string().max(4000).refine((value) => !value.startsWith('blob:'), 'Upload the attachment before saving').nullable().optional(),
  document_name: z.string().max(500).nullable().optional(),
  branch_id: z.uuid().nullable().optional(),
});
const createSchema = metadata.extend({ employee_id: z.uuid(), employee_changes: jsonObject.optional(), employee_before: jsonObject.optional() }).strict();
const updateSchema = metadata.partial().extend({ employee_changes: jsonObject.optional(), expected_updated_at: z.iso.datetime({ offset: true }) }).strict();
export type MovementCreate = z.infer<typeof createSchema>;
export type MovementUpdate = z.infer<typeof updateSchema>;
export type EmployeeDelta = Record<string, { before: Prisma.JsonValue; after: Prisma.JsonValue }>;

export function parseMovementBody(body: unknown, mode: 'create'): MovementCreate;
export function parseMovementBody(body: unknown, mode: 'update'): MovementUpdate;
export function parseMovementBody(body: unknown, mode: 'create' | 'update') {
  const result = (mode === 'create' ? createSchema : updateSchema).safeParse(body);
  if (!result.success) throw new ValidationError('Invalid movement', { errors: result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`) });
  if (result.data.employee_changes !== undefined) parseMovementPatch(result.data.employee_changes);
  return result.data;
}

const bulkItemSchema = metadata.extend({ employee_id: z.uuid(), employee_changes: jsonObject.optional(), employee_before: jsonObject.optional(), rowNumber: z.number().int().positive() }).strict();
const bulkSchema = z.array(bulkItemSchema).min(1).max(500);

/** One create() input per row, for the bulk-commit and validate-only endpoints alike. */
export function parseMovementBulkBody(body: unknown): { rowNumber: number; input: MovementCreate }[] {
  const result = bulkSchema.safeParse(body);
  if (!result.success) throw new ValidationError('Invalid movement batch', { errors: result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`) });
  return result.data.map(({ rowNumber, ...input }) => {
    if (input.employee_changes !== undefined) parseMovementPatch(input.employee_changes);
    return { rowNumber, input: input as MovementCreate };
  });
}

/**
 * Date-only part of a date value. This parser returns dates as full ISO timestamps, and callers
 * (employeeWrite, applyScheduled, movement delete) re-parse that output, so it must accept them.
 */
function dateOnlyPart(value: unknown): string | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  if (typeof value !== 'string') return null;
  const match = /^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?)?$/.exec(value.trim());
  return match ? match[1] : null;
}

export function parseMovementPatch(input: Record<string, unknown>): Record<string, unknown> {
  const normalized: Record<string, unknown> = { ...input };
  for (const [key, value] of Object.entries(input)) {
    if (!MOVEMENT_FIELDS.has(key)) throw new ValidationError(`${key} cannot be changed by a movement`);
    if (UUID_FIELDS.has(key) && value !== null && value !== '' && !z.uuid().safeParse(value).success) throw new ValidationError(`${key} must be a UUID`);
    if (DATE_FIELDS.has(key) && value !== null && value !== '') {
      const datePart = dateOnlyPart(value);
      if (!datePart || !movementDate.safeParse(datePart).success) throw new ValidationError(`${key} must be a valid date`);
      normalized[key] = datePart;
    }
    if (key === 'rate_items' && value !== null && !Array.isArray(value)) throw new ValidationError('rate_items must be a list');
  }
  if (!Object.keys(normalized).length) return {};
  const { data, errors } = parseEmployeePatch(normalized);
  if (errors.length) throw new ValidationError('Invalid employee changes', { errors });
  return data;
}

export function normalizeValue(value: unknown): Prisma.JsonValue {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (value instanceof Prisma.Decimal) return value.toNumber();
  if (Array.isArray(value)) return value.map(normalizeValue);
  if (typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeValue(item)]));
  return value as Prisma.JsonValue;
}

export function sameFieldValue(key: string, left: unknown, right: unknown): boolean {
  if (NUMBER_FIELDS.has(key) && left != null && right != null) return Number(left) === Number(right);
  return isDeepStrictEqual(normalizeValue(left), normalizeValue(right));
}

export function buildEmployeeDelta(employee: Record<string, unknown>, patch: Record<string, unknown>): EmployeeDelta {
  return Object.fromEntries(Object.entries(patch).filter(([key, value]) => !sameFieldValue(key, employee[key], value))
    .map(([key, value]) => [key, { before: normalizeValue(employee[key]), after: normalizeValue(value) }]));
}

export function deltaValues(delta: EmployeeDelta, side: 'before' | 'after'): Record<string, unknown> {
  return Object.fromEntries(Object.entries(delta).map(([key, value]) => [key, value[side]]));
}

const SNAPSHOT_ALIASES: Record<string, string[]> = {
  bu_full_name: ['bu', 'branch_name'], position: ['designation'], employment_type: ['employee_type'],
  line_manager: ['supervisor'], contract_effective_date: ['contract_start_date'],
  basic_salary: ['salary', 'new_salary'], contract_rate: ['salary', 'new_salary'],
  contract_rate_currency: ['salary_currency'], contract_rate_frequency: ['salary_freq'],
  contract_rate_after: ['salary_after'], contract_rate_after_currency: ['salary_after_currency'],
  contract_rate_after_frequency: ['salary_after_freq'], payroll_structure: ['salary_type'],
};

export function snapshotToPatch(snapshot: unknown): Record<string, unknown> {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return {};
  const values = snapshot as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const key of MOVEMENT_FIELDS) {
    const source = [key, ...(SNAPSHOT_ALIASES[key] || [])].find((alias) => Object.hasOwn(values, alias));
    if (source) patch[key] = values[source];
  }
  return patch;
}

export function movementSnapshot(employee: Record<string, unknown>, supplied: Record<string, unknown> = {}): Prisma.InputJsonObject {
  const snapshot = { ...supplied, ...Object.fromEntries([...MOVEMENT_FIELDS].map((key) => [key, normalizeValue(employee[key])])) };
  for (const [key, aliases] of Object.entries(SNAPSHOT_ALIASES)) for (const alias of aliases) snapshot[alias] = snapshot[key];
  return normalizeValue(snapshot) as Prisma.InputJsonObject;
}
