import {
  addDaysIso,
  todayIso,
  type AssignmentPeriod,
  type AssignmentPeriodRow,
} from './schedule-template-assignments.service.js';
import {
  isActiveTemplate,
  isUuid,
  uniqueEmployeeIds,
  type ScheduleTemplateLike,
} from './schedule-template-conflicts.js';

export type ScheduleTemplateWithPeriods = ScheduleTemplateLike & {
  assignment_periods?: AssignmentPeriodRow[];
  total_employee?: number;
};

const BASE_EFFECTIVE_FROM = '2000-01-01';

function normalizePeriods(value: unknown): AssignmentPeriodRow[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is AssignmentPeriodRow =>
        Boolean(item)
        && typeof item === 'object'
        && typeof (item as AssignmentPeriodRow).employee_id === 'string'
        && typeof (item as AssignmentPeriodRow).effective_from === 'string',
    )
    .map((item) => ({
      employee_id: item.employee_id,
      effective_from: item.effective_from.slice(0, 10),
      effective_to: item.effective_to ? item.effective_to.slice(0, 10) : null,
    }));
}

function isPeriodActiveOn(period: AssignmentPeriodRow, onDate: string): boolean {
  return period.effective_from <= onDate && (!period.effective_to || onDate <= period.effective_to);
}

function normalizeRange(period?: AssignmentPeriod, fallbackDate: string = todayIso()): { effectiveFrom: string; effectiveTo: string | null } {
  const effectiveFrom = period?.effectiveFrom?.slice(0, 10) || fallbackDate;
  const effectiveTo = period?.effectiveTo ? period.effectiveTo.slice(0, 10) : null;
  return { effectiveFrom, effectiveTo };
}

function splitPeriodsForRange(
  periods: AssignmentPeriodRow[],
  employeeId: string,
  effectiveFrom: string,
  effectiveTo: string | null,
): AssignmentPeriodRow[] {
  const previousDay = addDaysIso(effectiveFrom, -1);
  const nextDay = effectiveTo ? addDaysIso(effectiveTo, 1) : null;
  const result: AssignmentPeriodRow[] = [];

  for (const period of periods) {
    if (period.employee_id !== employeeId) {
      result.push(period);
      continue;
    }
    const startsAfter = Boolean(effectiveTo && period.effective_from > effectiveTo);
    const endsBefore = Boolean(period.effective_to && period.effective_to < effectiveFrom);
    if (startsAfter || endsBefore) {
      result.push(period);
      continue;
    }
    if (period.effective_from < effectiveFrom) {
      result.push({
        employee_id: employeeId,
        effective_from: period.effective_from,
        effective_to: previousDay,
      });
    }
    if (effectiveTo && nextDay && (period.effective_to === null || period.effective_to > effectiveTo)) {
      result.push({
        employee_id: employeeId,
        effective_from: nextDay,
        effective_to: period.effective_to,
      });
    }
  }

  return result;
}

function mergeAndSortPeriods(periods: AssignmentPeriodRow[]): AssignmentPeriodRow[] {
  const byKey = new Map<string, AssignmentPeriodRow>();
  for (const period of periods) {
    byKey.set(`${period.employee_id}:${period.effective_from}`, period);
  }
  return [...byKey.values()].sort((a, b) => a.effective_from.localeCompare(b.effective_from));
}

export function applyJsonTemplatePeriod(
  templates: ScheduleTemplateLike[],
  employeeId: string,
  targetTemplateId: string | null,
  period?: AssignmentPeriod,
  onDate: string = todayIso(),
): ScheduleTemplateWithPeriods[] {
  const { effectiveFrom, effectiveTo } = normalizeRange(period, onDate);

  return templates.map((template) => {
    if (isUuid(template.id)) return template as ScheduleTemplateWithPeriods;

    const currentIds = uniqueEmployeeIds(template.assigned_employee_ids);
    let periods = normalizePeriods((template as ScheduleTemplateWithPeriods).assignment_periods);
    const hasEmployeePeriod = periods.some((p) => p.employee_id === employeeId);
    if (!hasEmployeePeriod && currentIds.includes(employeeId)) {
      periods.push({
        employee_id: employeeId,
        effective_from: BASE_EFFECTIVE_FROM,
        effective_to: null,
      });
    }

    periods = splitPeriodsForRange(periods, employeeId, effectiveFrom, effectiveTo);
    if (targetTemplateId && template.id === targetTemplateId) {
      periods.push({
        employee_id: employeeId,
        effective_from: effectiveFrom,
        effective_to: effectiveTo,
      });
    }
    const mergedPeriods = mergeAndSortPeriods(periods);
    const employeePeriods = mergedPeriods.filter((p) => p.employee_id === employeeId);
    const activeToday = employeePeriods.some((p) => isPeriodActiveOn(p, onDate));

    const withoutEmployee = currentIds.filter((id) => id !== employeeId);
    const nextIds = activeToday ? [...withoutEmployee, employeeId] : withoutEmployee;
    const isTarget = Boolean(targetTemplateId && template.id === targetTemplateId);
    const total = isActiveTemplate(template) ? nextIds.length : 0;

    const hadPeriods = Array.isArray((template as ScheduleTemplateWithPeriods).assignment_periods);
    return {
      ...template,
      assigned_employee_ids: nextIds,
      total_employee: total,
      ...(mergedPeriods.length > 0 || isTarget || hadPeriods ? { assignment_periods: mergedPeriods } : {}),
    };
  });
}

export function findJsonEmployeePeriod(
  templates: ScheduleTemplateLike[],
  employeeId: string,
  onDate: string = todayIso(),
): { schedule_template_id: string; effective_from: string; effective_to: string | null } | null {
  const matches: Array<{ templateId: string; from: string; to: string | null }> = [];
  for (const template of templates) {
    if (!isActiveTemplate(template) || isUuid(template.id)) continue;
    const periods = normalizePeriods((template as ScheduleTemplateWithPeriods).assignment_periods);
    for (const period of periods) {
      if (period.employee_id === employeeId && isPeriodActiveOn(period, onDate)) {
        matches.push({ templateId: template.id, from: period.effective_from, to: period.effective_to });
      }
    }
  }
  if (matches.length === 0) return null;
  matches.sort((a, b) => b.from.localeCompare(a.from));
  return {
    schedule_template_id: matches[0].templateId,
    effective_from: matches[0].from,
    effective_to: matches[0].to,
  };
}
