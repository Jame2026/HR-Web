import { Prisma } from '@prisma/client';
import { AppError } from '../../../utils/http-error.js';

/**
 * Conflict detection for the product rule "one employee = one active schedule template".
 */
export type Tx = Prisma.TransactionClient;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Template ids minted by the browser (`st-<timestamp>`) are not UUIDs and cannot be stored relationally. */
export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_PATTERN.test(value);

export interface ScheduleTemplateLike {
  id: string;
  title?: string;
  status?: string;
  assigned_employee_ids?: unknown[];
}

export interface AssignmentConflict {
  employeeId: string;
  employee: string;
  templateId: string;
  template: string;
}

export interface ActiveAssignmentRow {
  employee_id: string;
  template_id: string;
  title: string | null;
}

/** 409 carrying every conflict, so a bulk assignment reports all of them at once. */
export class ScheduleTemplateConflictError extends AppError {
  constructor(conflicts: AssignmentConflict[]) {
    super(
      conflicts
        .map((conflict) => `Employee ${conflict.employee} is already assigned to template ${conflict.template}`)
        .join('; '),
      409,
      { conflicts },
    );
  }
}

export function isActiveTemplate(template: ScheduleTemplateLike): boolean {
  return template.status !== 'Disabled';
}

export function uniqueEmployeeIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => typeof id === 'string' && id.length > 0))];
}

function targetColumnLabel(meta: { target?: unknown } | undefined): string {
  if (Array.isArray(meta?.target)) return meta.target.join(', ');
  if (typeof meta?.target === 'string') return meta.target;
  return '';
}

/** Postgres 23505 surfaces as meta.code for raw statements and as P2002 for typed ones. */
export function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  const meta = (error as { meta?: { code?: unknown; target?: unknown } }).meta;
  if (code === '23505' || meta?.code === '23505') return true;
  if (code !== 'P2002') return false;
  const target = targetColumnLabel(meta);
  return target.length === 0 || /uniq_active_template_per_employee/.test(target);
}

async function employeeLabels(tx: Tx, ids: string[]): Promise<Map<string, string>> {
  const rows = ids.length
    ? await tx.employees.findMany({
      where: { id: { in: ids } },
      select: { id: true, first_name: true, last_name: true, employee_code: true },
    })
    : [];
  return new Map(rows.map((row) => {
    const name = [row.first_name, row.last_name].filter(Boolean).join(' ').trim();
    const code = row.employee_code?.trim();
    const label = code && name ? `${name} (${code})` : code || name || row.id;
    return [row.id, label];
  }));
}

async function buildConflictError(
  tx: Tx,
  raw: Array<{ employeeId: string; templateId: string; template: string }>,
): Promise<ScheduleTemplateConflictError> {
  const labels = await employeeLabels(tx, [...new Set(raw.map((item) => item.employeeId))]);
  return new ScheduleTemplateConflictError(raw.map((item) => ({
    employeeId: item.employeeId,
    employee: labels.get(item.employeeId) ?? item.employeeId,
    templateId: item.templateId,
    template: item.template,
  })));
}

export function uuidList(ids: string[]) {
  return Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`));
}

/** Active rows for these employees, optionally excluding the template being edited and templates rewritten by the same payload. */
export async function findActiveConflicts(
  tx: Tx,
  employeeIds: string[],
  options: { currentTemplateId?: string | null; excludedTemplateIds?: string[] } = {},
): Promise<ActiveAssignmentRow[]> {
  const ids = [...new Set(employeeIds.filter(isUuid))];
  if (ids.length === 0) return [];
  const excluded = (options.excludedTemplateIds ?? []).filter(isUuid);
  return tx.$queryRaw<ActiveAssignmentRow[]>`
    SELECT a.employee_id, a.template_id, t.title
    FROM public.schedule_template_assignments a
    JOIN public.schedule_templates t ON t.id = a.template_id
    WHERE a.is_active
      AND a.deleted_at IS NULL
      AND a.employee_id = ANY(ARRAY[${uuidList(ids)}]::uuid[])
      ${options.currentTemplateId && isUuid(options.currentTemplateId)
        ? Prisma.sql`AND a.template_id <> ${options.currentTemplateId}::uuid`
        : Prisma.empty}
      ${excluded.length > 0
        ? Prisma.sql`AND a.template_id <> ALL(ARRAY[${uuidList(excluded)}]::uuid[])`
        : Prisma.empty}
  `;
}

/** Throws a 409 naming every employee that already holds a different active template. */
export async function assertNoRosterConflicts(
  tx: Tx,
  employeeIds: string[],
  options: { currentTemplateId?: string | null; excludedTemplateIds?: string[] } = {},
): Promise<void> {
  const rows = await findActiveConflicts(tx, employeeIds, options);
  if (rows.length === 0) return;
  throw await buildConflictError(tx, rows.map((row) => ({
    employeeId: row.employee_id,
    templateId: row.template_id,
    template: row.title || row.template_id,
  })));
}

/** Throws a 409 when one employee appears in two active templates of the same payload. */
export async function assertNoSnapshotConflicts(tx: Tx, templates: ScheduleTemplateLike[]): Promise<void> {
  const firstAssignment = new Map<string, ScheduleTemplateLike>();
  const duplicates: Array<{ employeeId: string; templateId: string; template: string }> = [];
  for (const template of templates) {
    if (!isActiveTemplate(template)) continue;
    for (const employeeId of uniqueEmployeeIds(template.assigned_employee_ids)) {
      const existing = firstAssignment.get(employeeId);
      if (!existing) {
        firstAssignment.set(employeeId, template);
        continue;
      }
      duplicates.push({
        employeeId,
        templateId: existing.id,
        template: existing.title || existing.id,
      });
    }
  }
  if (duplicates.length === 0) return;
  throw await buildConflictError(tx, duplicates);
}

export async function conflictErrorFor(
  db: Tx,
  employeeIds: string[],
  options: { currentTemplateId?: string | null; excludedTemplateIds?: string[] } = {},
): Promise<ScheduleTemplateConflictError | null> {
  const rows = await findActiveConflicts(db, employeeIds, options);
  if (rows.length === 0) return null;
  return buildConflictError(db, rows.map((row) => ({
    employeeId: row.employee_id,
    templateId: row.template_id,
    template: row.title || row.template_id,
  })));
}
