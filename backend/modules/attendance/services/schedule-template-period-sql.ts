import { Prisma } from '@prisma/client';
import { isUuid, uuidList, type Tx } from './schedule-template-conflicts.js';

export interface AssignmentPeriod {
  effectiveFrom?: string;
  effectiveTo?: string | null;
}

export interface AssignmentPeriodRow {
  employee_id: string;
  effective_from: string;
  effective_to: string | null;
}

export interface RosterUpdate extends AssignmentPeriod {
  templateId: string;
  employeeIds: string[];
  isActive: boolean;
}

export interface PeriodOverlapRow {
  template_id: string;
  employee_id: string;
  effective_from: Date | string;
  effective_to: Date | string | null;
}

export interface SplitContinuation {
  templateId: string;
  employeeId: string;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function asIsoDate(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export function normalizePeriod(period?: AssignmentPeriod): { effectiveFrom: string; effectiveTo: string | null } {
  const effectiveFrom = period?.effectiveFrom?.slice(0, 10) || todayIso();
  const effectiveTo = period?.effectiveTo ? period.effectiveTo.slice(0, 10) : null;
  return { effectiveFrom, effectiveTo };
}

export function buildContinuations(
  overlapping: PeriodOverlapRow[],
  effectiveTo: string,
): SplitContinuation[] {
  const nextDay = addDaysIso(effectiveTo, 1);
  const out: SplitContinuation[] = [];
  for (const row of overlapping) {
    const oldTo = asIsoDate(row.effective_to);
    if (oldTo === null || oldTo > effectiveTo) {
      out.push({ templateId: row.template_id, employeeId: row.employee_id, effectiveFrom: nextDay, effectiveTo: oldTo });
    }
  }
  return out;
}

export async function upsertPeriodRows(tx: Tx, rows: SplitContinuation[]): Promise<void> {
  if (rows.length === 0) return;
  const values = Prisma.join(
    rows.map((row) => Prisma.sql`(${row.templateId}::uuid, ${row.employeeId}::uuid, ${row.effectiveFrom}::date, ${row.effectiveTo}::date)`),
  );
  await tx.$executeRaw`
    INSERT INTO public.schedule_template_assignments (template_id, employee_id, effective_from, effective_to, is_active, deleted_at)
    SELECT wanted.template_id, wanted.employee_id, wanted.effective_from, wanted.effective_to, true, NULL
    FROM (VALUES ${values}) AS wanted(template_id, employee_id, effective_from, effective_to)
    ON CONFLICT (template_id, employee_id, effective_from)
    DO UPDATE SET effective_to = EXCLUDED.effective_to, is_active = true, deleted_at = NULL, updated_at = now()
  `;
}

export async function closeEmployeePeriods(
  tx: Tx,
  employeeIds: string[],
  effectiveFrom: string,
  effectiveTo: string | null,
  excludeTemplateId?: string | null,
): Promise<void> {
  const ids = [...new Set(employeeIds.filter(isUuid))];
  if (ids.length === 0) return;
  const previousDay = addDaysIso(effectiveFrom, -1);
  const excludeClause = excludeTemplateId && isUuid(excludeTemplateId)
    ? Prisma.sql`AND template_id <> ${excludeTemplateId}::uuid`
    : Prisma.empty;
  const overlapClause = effectiveTo ? Prisma.sql`AND effective_from <= ${effectiveTo}::date` : Prisma.empty;

  let continuations: SplitContinuation[] = [];
  if (effectiveTo) {
    const overlapping = await tx.$queryRaw<PeriodOverlapRow[]>`
      SELECT template_id, employee_id, effective_from, effective_to
      FROM public.schedule_template_assignments
      WHERE is_active = true
        AND deleted_at IS NULL
        AND employee_id = ANY(ARRAY[${uuidList(ids)}]::uuid[])
        AND effective_from <= ${effectiveTo}::date
        AND (effective_to IS NULL OR effective_to >= ${effectiveFrom}::date)
        ${excludeClause}
    `;
    continuations = buildContinuations(overlapping, effectiveTo);
  }

  await tx.$executeRaw`
    UPDATE public.schedule_template_assignments
    SET effective_to = ${previousDay}::date, updated_at = now()
    WHERE is_active = true
      AND deleted_at IS NULL
      AND employee_id = ANY(ARRAY[${uuidList(ids)}]::uuid[])
      AND effective_from < ${effectiveFrom}::date
      AND (effective_to IS NULL OR effective_to >= ${effectiveFrom}::date)
      ${excludeClause}
  `;

  await tx.$executeRaw`
    UPDATE public.schedule_template_assignments
    SET is_active = false, deleted_at = now(), updated_at = now()
    WHERE is_active = true
      AND deleted_at IS NULL
      AND employee_id = ANY(ARRAY[${uuidList(ids)}]::uuid[])
      AND effective_from >= ${effectiveFrom}::date
      ${overlapClause}
      ${excludeClause}
  `;

  await upsertPeriodRows(tx, continuations);
}

export async function splitRemovedTemplateRows(
  tx: Tx,
  templateId: string,
  keepEmployeeIds: string[],
  isActive: boolean,
  effectiveFrom: string,
  effectiveTo: string | null,
): Promise<void> {
  const previousDay = addDaysIso(effectiveFrom, -1);
  const keepClause = isActive && keepEmployeeIds.length > 0
    ? Prisma.sql`AND employee_id <> ALL(ARRAY[${uuidList(keepEmployeeIds)}]::uuid[])`
    : Prisma.empty;
  const overlapClause = effectiveTo ? Prisma.sql`AND effective_from <= ${effectiveTo}::date` : Prisma.empty;

  let continuations: SplitContinuation[] = [];
  if (effectiveTo) {
    const overlapping = await tx.$queryRaw<PeriodOverlapRow[]>`
      SELECT template_id, employee_id, effective_from, effective_to
      FROM public.schedule_template_assignments
      WHERE template_id = ${templateId}::uuid
        AND is_active = true
        AND deleted_at IS NULL
        AND effective_from <= ${effectiveTo}::date
        AND (effective_to IS NULL OR effective_to >= ${effectiveFrom}::date)
        ${keepClause}
    `;
    continuations = buildContinuations(overlapping, effectiveTo);
  }

  await tx.$executeRaw`
    UPDATE public.schedule_template_assignments
    SET effective_to = ${previousDay}::date, updated_at = now()
    WHERE template_id = ${templateId}::uuid
      AND is_active = true
      AND deleted_at IS NULL
      AND effective_from < ${effectiveFrom}::date
      AND (effective_to IS NULL OR effective_to >= ${effectiveFrom}::date)
      ${keepClause}
  `;

  await tx.$executeRaw`
    UPDATE public.schedule_template_assignments
    SET is_active = false, deleted_at = now(), updated_at = now()
    WHERE template_id = ${templateId}::uuid
      AND (is_active = true OR deleted_at IS NULL)
      AND effective_from >= ${effectiveFrom}::date
      ${overlapClause}
      ${keepClause}
  `;

  await upsertPeriodRows(tx, continuations);
}
