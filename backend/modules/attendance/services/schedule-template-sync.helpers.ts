import { ValidationError } from '../../../utils/http-error.js';
import {
  type AssignmentPeriod,
  type AssignmentPeriodRow,
} from './schedule-template-assignments.service.js';
import {
  isActiveTemplate,
  isUuid,
  type ScheduleTemplateLike,
  type Tx,
} from './schedule-template-conflicts.js';
import {
  applyJsonTemplatePeriod,
  type ScheduleTemplateWithPeriods,
} from './schedule-template-json-periods.js';
import {
  loadTemplateShiftSource,
  pickPrimaryTemplateShiftCode,
  syncEmployeeShiftFromTemplate,
} from './schedule-template-shift.js';

export function uniqueIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => typeof id === 'string' && id.length > 0))];
}

export function assertUniqueTemplateIds(templates: ScheduleTemplateLike[]): void {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const template of templates) {
    if (typeof template.id !== 'string' || !template.id) {
      throw new ValidationError('Every schedule template needs an id');
    }
    if (seen.has(template.id)) duplicates.add(template.id);
    seen.add(template.id);
  }
  if (duplicates.size > 0) {
    throw new ValidationError(`Duplicate schedule template id(s): ${[...duplicates].join(', ')}`);
  }
}

export function assertValidPeriod(period?: AssignmentPeriod): void {
  if (period?.effectiveFrom && period.effectiveTo && period.effectiveTo < period.effectiveFrom) {
    throw new ValidationError('effectiveTo must be on or after effectiveFrom');
  }
}

export function mergeIncomingTemplates(
  templates: ScheduleTemplateLike[],
  storedById: Map<string, ScheduleTemplateLike>,
): ScheduleTemplateWithPeriods[] {
  return templates.map((template) => {
    const existing = storedById.get(template.id);
    const keepStored = isUuid(template.id) && (!existing || Array.isArray(template.assigned_employee_ids));
    if (!keepStored) {
      const existingPeriods = (existing as ScheduleTemplateWithPeriods | undefined)?.assignment_periods;
      const incomingPeriods = (template as ScheduleTemplateWithPeriods).assignment_periods;
      return !Array.isArray(incomingPeriods) && Array.isArray(existingPeriods)
        ? { ...template, assignment_periods: existingPeriods }
        : template;
    }
    return { ...template, assigned_employee_ids: uniqueIds(existing?.assigned_employee_ids) };
  });
}

function seedMissingPriorPeriod(
  templates: ScheduleTemplateWithPeriods[],
  storedById: Map<string, ScheduleTemplateLike>,
  targetId: string,
  empId: string,
): ScheduleTemplateWithPeriods[] {
  return templates.map((item) => {
    if (isUuid(item.id) || item.id === targetId) return item;
    const storedItem = storedById.get(item.id);
    const wasAssigned = uniqueIds(storedItem?.assigned_employee_ids).includes(empId);
    const itemPeriods: AssignmentPeriodRow[] = Array.isArray(item.assignment_periods) ? item.assignment_periods : [];
    if (!wasAssigned || itemPeriods.some((p) => p.employee_id === empId)) return item;
    return {
      ...item,
      assignment_periods: [...itemPeriods, { employee_id: empId, effective_from: '2000-01-01', effective_to: null }],
    };
  });
}

export function applyBulkJsonPeriods(
  templates: ScheduleTemplateWithPeriods[],
  storedById: Map<string, ScheduleTemplateLike>,
): ScheduleTemplateWithPeriods[] {
  let result = templates;
  for (const template of templates) {
    if (isUuid(template.id) || !isActiveTemplate(template)) continue;
    const effectiveFrom = (template as { effective_from?: string | null }).effective_from;
    const effectiveTo = (template as { effective_to?: string | null }).effective_to ?? null;
    if (!effectiveFrom && !effectiveTo) continue;
    const prevIds = new Set(uniqueIds(storedById.get(template.id)?.assigned_employee_ids));
    const addedIds = uniqueIds(template.assigned_employee_ids).filter((id) => !prevIds.has(id));
    for (const empId of addedIds) {
      result = seedMissingPriorPeriod(result, storedById, template.id, empId);
      result = applyJsonTemplatePeriod(result, empId, template.id, {
        effectiveFrom: effectiveFrom ?? undefined,
        effectiveTo,
      });
    }
  }
  return result;
}

export async function syncChangedTemplateShifts(
  tx: Tx,
  before: ScheduleTemplateLike[],
  after: ScheduleTemplateLike[],
): Promise<void> {
  const activeOwner = (templates: ScheduleTemplateLike[]) => {
    const map = new Map<string, ScheduleTemplateLike>();
    for (const template of templates) {
      if (!isActiveTemplate(template)) continue;
      for (const empId of uniqueIds(template.assigned_employee_ids)) {
        if (!map.has(empId)) map.set(empId, template);
      }
    }
    return map;
  };
  const prevByEmp = activeOwner(before);
  const nextByEmp = activeOwner(after);
  const affected: Array<{ employeeId: string; template: ScheduleTemplateLike | null }> = [];
  for (const employeeId of new Set([...prevByEmp.keys(), ...nextByEmp.keys()])) {
    const prev = prevByEmp.get(employeeId) ?? null;
    const next = nextByEmp.get(employeeId) ?? null;
    if (prev?.id === next?.id && pickPrimaryTemplateShiftCode(prev) === pickPrimaryTemplateShiftCode(next)) continue;
    affected.push({ employeeId, template: next });
  }
  await affected.reduce(
    (chain, item) => chain.then(async () => {
      const source = item.template ? await loadTemplateShiftSource(tx, item.template) : null;
      await syncEmployeeShiftFromTemplate(tx, item.employeeId, source);
    }),
    Promise.resolve(),
  );
}
