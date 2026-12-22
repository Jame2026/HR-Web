import { isUuid, uniqueEmployeeIds, uuidList, type ScheduleTemplateLike, type Tx } from './schedule-template-conflicts.js';
import { loadTemplateShiftSource, syncEmployeeShiftFromTemplate } from './schedule-template-shift.js';
import {
  addDaysIso,
  asIsoDate,
  closeEmployeePeriods,
  normalizePeriod,
  splitRemovedTemplateRows,
  todayIso,
  upsertPeriodRows,
  type AssignmentPeriod,
  type AssignmentPeriodRow,
  type RosterUpdate,
} from './schedule-template-period-sql.js';

export { addDaysIso, todayIso, type AssignmentPeriod, type AssignmentPeriodRow, type RosterUpdate };

const SETTING_KEY = 'schedule_templates';

export async function replaceRosters(tx: Tx, updates: RosterUpdate[]): Promise<void> {
  const writable = updates
    .filter((update) => isUuid(update.templateId))
    .map((update) => ({
      templateId: update.templateId,
      employeeIds: [...new Set(update.employeeIds.filter(isUuid))],
      isActive: update.isActive,
      ...normalizePeriod(update),
    }));
  if (writable.length === 0) return;

  for (const update of writable) {
    await splitRemovedTemplateRows(
      tx,
      update.templateId,
      update.employeeIds,
      update.isActive,
      update.effectiveFrom,
      update.effectiveTo,
    );
    if (!update.isActive || update.employeeIds.length === 0) continue;

    if (!update.effectiveTo) {
      const previousDay = addDaysIso(update.effectiveFrom, -1);
      await tx.$executeRaw`
        UPDATE public.schedule_template_assignments
        SET effective_to = ${previousDay}::date, updated_at = now()
        WHERE template_id = ${update.templateId}::uuid
          AND is_active = true
          AND deleted_at IS NULL
          AND employee_id = ANY(ARRAY[${uuidList(update.employeeIds)}]::uuid[])
          AND effective_from < ${update.effectiveFrom}::date
          AND effective_to IS NULL
      `;
    }

    await closeEmployeePeriods(tx, update.employeeIds, update.effectiveFrom, update.effectiveTo, update.templateId);
    await upsertPeriodRows(
      tx,
      update.employeeIds.map((employeeId) => ({
        templateId: update.templateId,
        employeeId,
        effectiveFrom: update.effectiveFrom,
        effectiveTo: update.effectiveTo,
      })),
    );
  }
}

export async function releaseTemplate(tx: Tx, templateId: string, effectiveFrom: string = todayIso()): Promise<void> {
  if (!isUuid(templateId)) return;
  const previousDay = addDaysIso(effectiveFrom, -1);
  await tx.$executeRaw`
    UPDATE public.schedule_template_assignments
    SET effective_to = ${previousDay}::date, updated_at = now()
    WHERE template_id = ${templateId}::uuid
      AND is_active = true
      AND deleted_at IS NULL
      AND effective_from < ${effectiveFrom}::date
      AND (effective_to IS NULL OR effective_to >= ${effectiveFrom}::date)
  `;
  await tx.$executeRaw`
    UPDATE public.schedule_template_assignments
    SET is_active = false, deleted_at = now(), updated_at = now()
    WHERE template_id = ${templateId}::uuid
      AND (is_active OR deleted_at IS NULL)
      AND effective_from >= ${effectiveFrom}::date
  `;
}

export async function releaseEmployee(
  tx: Tx,
  employeeId: string,
  effectiveFrom: string = todayIso(),
  effectiveTo: string | null = null,
): Promise<void> {
  if (!isUuid(employeeId)) return;
  await closeEmployeePeriods(tx, [employeeId], effectiveFrom, effectiveTo);
}

export async function activeRosters(tx: Tx, templateIds: string[], onDate: string = todayIso()): Promise<Map<string, string[]>> {
  const ids = [...new Set(templateIds.filter(isUuid))];
  const rosters = new Map<string, string[]>();
  if (ids.length === 0) return rosters;
  const rows = await tx.$queryRaw<Array<{ template_id: string; employee_id: string }>>`
    SELECT DISTINCT template_id, employee_id
    FROM public.schedule_template_assignments
    WHERE is_active
      AND deleted_at IS NULL
      AND template_id = ANY(ARRAY[${uuidList(ids)}]::uuid[])
      AND effective_from <= ${onDate}::date
      AND (effective_to IS NULL OR effective_to >= ${onDate}::date)
  `;
  for (const row of rows) {
    const list = rosters.get(row.template_id) ?? [];
    list.push(row.employee_id);
    rosters.set(row.template_id, list);
  }
  return rosters;
}

export async function activePeriods(tx: Tx, templateIds: string[]): Promise<Map<string, AssignmentPeriodRow[]>> {
  const ids = [...new Set(templateIds.filter(isUuid))];
  const periods = new Map<string, AssignmentPeriodRow[]>();
  if (ids.length === 0) return periods;
  const rows = await tx.$queryRaw<Array<{ template_id: string; employee_id: string; effective_from: Date | string; effective_to: Date | string | null }>>`
    SELECT template_id, employee_id, effective_from, effective_to
    FROM public.schedule_template_assignments
    WHERE is_active
      AND deleted_at IS NULL
      AND template_id = ANY(ARRAY[${uuidList(ids)}]::uuid[])
    ORDER BY effective_from ASC
  `;
  for (const row of rows) {
    const from = asIsoDate(row.effective_from);
    if (!from) continue;
    const list = periods.get(row.template_id) ?? [];
    list.push({ employee_id: row.employee_id, effective_from: from, effective_to: asIsoDate(row.effective_to) });
    periods.set(row.template_id, list);
  }
  return periods;
}

export async function syncSettingRosters(tx: Tx, templates: ScheduleTemplateLike[]): Promise<ScheduleTemplateLike[]> {
  const ids = templates.map((template) => template.id);
  const [rosters, periods] = await Promise.all([activeRosters(tx, ids), activePeriods(tx, ids)]);
  return templates.map((template) => {
    if (!isUuid(template.id)) return template;
    const assigned = rosters.get(template.id) ?? [];
    const assignment_periods = periods.get(template.id) ?? [];
    return { ...template, assigned_employee_ids: assigned, assignment_periods, total_employee: assigned.length };
  });
}

function parseSetting(value: string | null | undefined): ScheduleTemplateLike[] {
  try {
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function applyEmployeeTemplate(
  tx: Tx,
  employeeId: string,
  templateId: string | null,
  period?: AssignmentPeriod,
): Promise<void> {
  const { effectiveFrom, effectiveTo } = normalizePeriod(period);
  await releaseEmployee(tx, employeeId, effectiveFrom, effectiveTo);
  if (templateId && isUuid(templateId)) {
    await replaceRosters(tx, [{ templateId, employeeIds: [employeeId], isActive: true, effectiveFrom, effectiveTo }]);
  }

  const setting = await tx.system_settings.findUnique({ where: { key: SETTING_KEY }, select: { value: true } });
  const templates = parseSetting(setting?.value);
  const selectedFromSetting = templateId ? templates.find((template) => template.id === templateId) : null;
  const shiftSource = await loadTemplateShiftSource(tx, selectedFromSetting ?? (templateId ? { id: templateId } : null));
  await syncEmployeeShiftFromTemplate(tx, employeeId, shiftSource);
  if (templates.length === 0) return;

  const detached = templates.map((template) => ({
    ...template,
    assigned_employee_ids: uniqueEmployeeIds(template.assigned_employee_ids).filter((id) => id !== employeeId),
  }));
  const next = detached.map((template) => template.id === templateId
    ? { ...template, assigned_employee_ids: [...uniqueEmployeeIds(template.assigned_employee_ids), employeeId] }
    : template);
  const synced = (await syncSettingRosters(tx, next)).map((template) => ({
    ...template,
    total_employee: uniqueEmployeeIds(template.assigned_employee_ids).length,
  }));

  await tx.system_settings.upsert({
    where: { key: SETTING_KEY },
    create: { key: SETTING_KEY, value: JSON.stringify(synced), type: 'json' },
    update: { value: JSON.stringify(synced), updated_at: new Date() },
  });
}
