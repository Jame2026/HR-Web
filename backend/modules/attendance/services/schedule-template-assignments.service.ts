import { Prisma } from '@prisma/client';
import {
  isUuid,
  uniqueEmployeeIds,
  uuidList,
  type ScheduleTemplateLike,
  type Tx,
} from './schedule-template-conflicts.js';
import {
  loadTemplateShiftSource,
  syncEmployeeShiftFromTemplate,
} from './schedule-template-shift.js';

export interface RosterUpdate {
  templateId: string;
  employeeIds: string[];
  isActive: boolean;
}

export async function replaceRosters(
  tx: Tx,
  updates: RosterUpdate[],
): Promise<void> {
  const writable = updates
    .filter((update) => isUuid(update.templateId))
    .map((update) => ({
      templateId: update.templateId,
      employeeIds: [...new Set(update.employeeIds.filter(isUuid))],
      isActive: update.isActive,
    }));
  if (writable.length === 0) return;

  const templateIds = writable.map((update) => update.templateId);
  const wanted = writable.flatMap((update) => update.isActive
    ? update.employeeIds.map((employeeId) => ({ templateId: update.templateId, employeeId }))
    : []);

  // Phase 1: deactivate every row of these templates except the exact wanted pairs.
  const pairs = wanted.length > 0
    ? Prisma.sql`AND NOT EXISTS (
        SELECT 1 FROM (VALUES ${Prisma.join(wanted.map((pair) => Prisma.sql`(${pair.templateId}::uuid, ${pair.employeeId}::uuid)`))}) AS keep(template_id, employee_id)
        WHERE keep.template_id = a.template_id AND keep.employee_id = a.employee_id
      )`
    : Prisma.empty;
  await tx.$executeRaw`
    UPDATE public.schedule_template_assignments a
    SET is_active = false, deleted_at = now(), updated_at = now()
    WHERE a.template_id = ANY(ARRAY[${uuidList(templateIds)}]::uuid[])
      AND (a.is_active OR a.deleted_at IS NULL)
      ${pairs}
  `;

  // Phase 2: reactivate (or create) exactly the wanted pairs.
  if (wanted.length === 0) return;
  const values = Prisma.join(wanted.map((pair) => Prisma.sql`(${pair.templateId}::uuid, ${pair.employeeId}::uuid)`));
  await tx.$executeRaw`
    INSERT INTO public.schedule_template_assignments (template_id, employee_id, is_active, deleted_at)
    SELECT wanted.template_id, wanted.employee_id, true, NULL
    FROM (VALUES ${values}) AS wanted(template_id, employee_id)
    ON CONFLICT (template_id, employee_id)
    DO UPDATE SET is_active = true, deleted_at = NULL, updated_at = now()
  `;
}

/** Frees every employee of a template that is being disabled or deleted. */
export async function releaseTemplate(tx: Tx, templateId: string): Promise<void> {
  if (!isUuid(templateId)) return;
  await tx.$executeRaw`
    UPDATE public.schedule_template_assignments
    SET is_active = false, deleted_at = now(), updated_at = now()
    WHERE template_id = ${templateId}::uuid
      AND (is_active OR deleted_at IS NULL)
  `;
}

/** Frees an employee from every active template. */
export async function releaseEmployee(tx: Tx, employeeId: string): Promise<void> {
  if (!isUuid(employeeId)) return;
  await tx.$executeRaw`
    UPDATE public.schedule_template_assignments
    SET is_active = false, deleted_at = now(), updated_at = now()
    WHERE employee_id = ${employeeId}::uuid
      AND is_active
      AND deleted_at IS NULL
  `;
}

/** Active roster for the given templates, keyed by template id. */
export async function activeRosters(tx: Tx, templateIds: string[]): Promise<Map<string, string[]>> {
  const ids = [...new Set(templateIds.filter(isUuid))];
  const rosters = new Map<string, string[]>();
  if (ids.length === 0) return rosters;
  const rows = await tx.$queryRaw<Array<{ template_id: string; employee_id: string }>>`
    SELECT template_id, employee_id
    FROM public.schedule_template_assignments
    WHERE is_active
      AND deleted_at IS NULL
      AND template_id = ANY(ARRAY[${uuidList(ids)}]::uuid[])
  `;
  for (const row of rows) {
    const list = rosters.get(row.template_id) ?? [];
    list.push(row.employee_id);
    rosters.set(row.template_id, list);
  }
  return rosters;
}

/** Rewrites `assigned_employee_ids` / `total_employee` from the relational store, so the setting never carries a stale roster. */
export async function syncSettingRosters(
  tx: Tx,
  templates: ScheduleTemplateLike[],
): Promise<ScheduleTemplateLike[]> {
  const rosters = await activeRosters(tx, templates.map((template) => template.id));
  return templates.map((template) => {
    if (!isUuid(template.id)) return template;
    const ids = rosters.get(template.id) ?? [];
    return { ...template, assigned_employee_ids: ids, total_employee: ids.length };
  });
}

const SETTING_KEY = 'schedule_templates';

function parseSetting(value: string | null | undefined): ScheduleTemplateLike[] {
  try {
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Assigns one employee to at most one template and mirrors the result into the
 * `schedule_templates` setting.
 */
export async function applyEmployeeTemplate(
  tx: Tx,
  employeeId: string,
  templateId: string | null,
): Promise<void> {
  await releaseEmployee(tx, employeeId);
  if (templateId && isUuid(templateId)) {
    await replaceRosters(tx, [{ templateId, employeeIds: [employeeId], isActive: true }]);
  }

  const setting = await tx.system_settings.findUnique({ where: { key: SETTING_KEY }, select: { value: true } });
  const templates = parseSetting(setting?.value);
  const selectedFromSetting = templateId ? templates.find((template) => template.id === templateId) : null;
  const shiftSource = await loadTemplateShiftSource(
    tx,
    selectedFromSetting ?? (templateId ? { id: templateId } : null),
  );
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
