import { prisma } from '../../../config/database.js';
import { NotFoundError, ValidationError } from '../../../utils/http-error.js';
import {
  assertNoRosterConflicts,
  assertNoSnapshotConflicts,
  isActiveTemplate,
  isUuid,
  type ScheduleTemplateLike,
  type Tx,
} from './schedule-template-conflicts.js';
import {
  activeRosters,
  releaseEmployee,
  releaseTemplate,
  replaceRosters,
  syncSettingRosters,
} from './schedule-template-assignments.service.js';
import {
  configuredTemplates,
  countForeignAssignments,
  findEmployees,
  findMyRecords,
  findMyShifts,
  findScheduleEmployee,
  findShiftForSchedule,
  findTemplate,
  getEmployeeTemplateId,
  getScheduleMatrix,
  listAssignments,
  listTemplateNames,
  listTemplates,
  loadSnapshot,
} from './schedule-template-queries.js';

const SETTING_KEY = 'schedule_templates';

function uniqueIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => typeof id === 'string' && id.length > 0))];
}

function assertUniqueTemplateIds(templates: ScheduleTemplateLike[]): void {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const template of templates) {
    if (typeof template.id !== 'string' || !template.id) throw new ValidationError('Every schedule template needs an id');
    if (seen.has(template.id)) duplicates.add(template.id);
    seen.add(template.id);
  }
  if (duplicates.size > 0) {
    throw new ValidationError(`Duplicate schedule template id(s): ${[...duplicates].join(', ')}`);
  }
}

/**
 * Owns every write to schedule templates, and is the only place that can
 * change who belongs to which template.
 *
 * Reads live in `schedule-template-queries.ts`; conflict detection lives in
 * `schedule-template-conflicts.ts`; the row writers live in
 * `schedule-template-assignments.service.ts`.
 */
export class ScheduleTemplateService {
  constructor(
    private readonly db = prisma,
    private readonly rows = {
      activeRosters,
      releaseEmployee,
      releaseTemplate,
      replaceRosters,
      syncSettingRosters,
    },
  ) {}

  // Re-exported so the controller keeps a single service dependency.
  readonly listTemplates = listTemplates;
  readonly listTemplateNames = listTemplateNames;
  readonly listAssignments = listAssignments;
  readonly findScheduleEmployee = findScheduleEmployee;
  readonly getEmployeeTemplateId = getEmployeeTemplateId;
  readonly findTemplate = findTemplate;
  readonly findEmployees = findEmployees;
  readonly findShiftForSchedule = findShiftForSchedule;
  readonly countForeignAssignments = countForeignAssignments;
  readonly getScheduleMatrix = getScheduleMatrix;
  readonly findMyRecords = findMyRecords;
  readonly findMyShifts = findMyShifts;

  getSetting(key: string) {
    return this.db.system_settings.findUnique({ where: { key }, select: { value: true, updated_at: true } });
  }

  /**
   * Saves the whole template list.
   *
   * Roster ownership has a single writer: PUT /schedule-templates/:id/assignments.
   * A second writer here is what let an employee land in two templates, so this
   * endpoint now rejects a payload that would create a conflict and leaves the
   * rows of existing templates untouched — only display fields (title, days,
   * status, remark, …) are stored. Browser-minted `st-…` templates have no rows,
   * so their roster lives in this setting and is checked here.
   */
  async saveSetting(key: string, value: string) {
    if (key !== SETTING_KEY) {
      return this.db.system_settings.upsert({ where: { key }, create: { key, value, type: 'json' }, update: { value, updated_at: new Date() } });
    }
    const incoming = configuredTemplates(value);
    assertUniqueTemplateIds(incoming);
    const templates: ScheduleTemplateLike[] = incoming.map((template) => ({
      ...template,
      assigned_employee_ids: uniqueIds(template.assigned_employee_ids),
    }));

    return this.db.$transaction(async (tx) => {
      const snapshot = await loadSnapshot(tx);
      const storedById = new Map(snapshot.configured.map((template) => [template.id, template]));
      // Relational templates keep whatever roster they already have; a
      // browser-minted id has no row, so the payload is authoritative.
      const merged = templates.map((template) => {
        const existing = storedById.get(template.id);
        const keepStored = isUuid(template.id) && (!existing || Array.isArray(template.assigned_employee_ids));
        if (!keepStored) return template;
        return { ...template, assigned_employee_ids: uniqueIds(existing?.assigned_employee_ids) };
      });

      await assertNoSnapshotConflicts(tx, merged);
      const settingOnly = merged.filter((template) => !isUuid(template.id) && isActiveTemplate(template));
      await assertNoRosterConflicts(tx, uniqueIds(settingOnly.flatMap((template) => template.assigned_employee_ids)));

      const next = merged.map((template) => ({
        ...template,
        total_employee: isActiveTemplate(template) ? uniqueIds(template.assigned_employee_ids).length : 0,
      }));
      return tx.system_settings.upsert({
        where: { key },
        create: { key, value: JSON.stringify(next), type: 'json' },
        update: { value: JSON.stringify(next), updated_at: new Date() },
      });
    });
  }

  /**
   * Assigns one employee to (at most) one template.
   *
   * Releasing first keeps this idempotent. The previous version also rewrote
   * every other template inside the JSON setting, so a stale browser copy could
   * drop other employees from their templates.
   */
  setEmployeeTemplate(employeeId: string, templateId: string | null) {
    return this.db.$transaction(async (tx) => {
      const employee = await tx.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true } });
      if (!employee) throw new NotFoundError('Employee not found');

      const snapshot = await loadSnapshot(tx);
      const selected = templateId
        ? [...snapshot.configured, ...snapshot.legacy].find((template) => template.id === templateId)
        : null;
      if (templateId && !selected) throw new NotFoundError('Working schedule not found');
      if (selected && !isActiveTemplate(selected)) throw new ValidationError('Working schedule is disabled');

      await this.rows.releaseEmployee(tx, employeeId);
      if (selected && isUuid(selected.id)) {
        await this.rows.replaceRosters(tx, [{ templateId: selected.id, employeeIds: [employeeId], isActive: true }]);
      }
      const synced = await this.writeSettingFromRosters(tx, snapshot.configured);
      const applied = selected && synced.some((template) => template.id === selected.id && uniqueIds(template.assigned_employee_ids).includes(employeeId));
      return { employee_id: employeeId, schedule_template_id: applied ? selected?.id ?? null : null };
    });
  }

  setScheduleOverride(
    input:
      | { employeeId: string; date: string; kind: 'shift'; shiftId: string }
      | { employeeId: string; date: string; kind: 'off' }
      | { employeeId: string; date: string; kind: 'clear' },
    updatedBy: string | null,
  ) {
    const date = new Date(`${input.date}T00:00:00.000Z`);
    if (input.kind === 'clear') {
      return this.db.attendance_schedule_overrides.deleteMany({
        where: { employee_id: input.employeeId, date },
      }).then(() => ({ employee_id: input.employeeId, date: input.date, state: 'clear', shift_id: null }));
    }
    const data = input.kind === 'off'
      ? { state: 'off', shift_id: null, updated_by: updatedBy }
      : { state: 'shift', shift_id: input.shiftId, updated_by: updatedBy };
    return this.db.attendance_schedule_overrides.upsert({
      where: { employee_id_date: { employee_id: input.employeeId, date } },
      create: { employee_id: input.employeeId, date, ...data },
      update: data,
    }).then((row) => ({
      employee_id: row.employee_id,
      date: input.date,
      state: row.state,
      shift_id: row.shift_id,
    }));
  }

  /**
   * Replaces one template's roster.
   *
   * The check and the write share a transaction; the partial unique index is the
   * backstop when two requests race past the check.
   */
  replaceAssignments(templateId: string, employeeIds: string[]) {
    return this.db.$transaction(async (tx) => {
      const template = await tx.schedule_templates.findFirst({ where: { id: templateId, deleted_at: null }, select: { id: true, status: true } });
      if (!template) throw new NotFoundError('Schedule template not found');
      const ids = [...new Set(employeeIds)];
      const active = template.status !== 'Disabled';
      if (active) await assertNoRosterConflicts(tx, ids, { currentTemplateId: templateId });
      await this.rows.replaceRosters(tx, [{ templateId, employeeIds: ids, isActive: active }]);
      const snapshot = await loadSnapshot(tx);
      await this.writeSettingFromRosters(tx, snapshot.configured);
      return { count: active ? ids.length : 0 };
    });
  }

  /**
   * Disables or re-enables a template in the setting.
   *
   * Disabling releases its employees, so a disabled template can never keep
   * blocking them from being assigned elsewhere.
   */
  async setTemplateStatus(templateId: string, status: 'Active' | 'Disabled') {
    const snapshot = await loadSnapshot(prisma);
    const known = [...snapshot.configured, ...snapshot.legacy].some((template) => template.id === templateId);
    if (!known) throw new NotFoundError('Schedule template not found');

    return this.db.$transaction(async (tx) => {
      await tx.schedule_templates.updateMany({ where: { id: templateId }, data: { status } });
      if (status === 'Disabled') await this.rows.releaseTemplate(tx, templateId);

      const current = await loadSnapshot(tx);
      const present = current.configured.some((template) => template.id === templateId);
      const next = present
        ? current.configured.map((template) => (template.id === templateId ? { ...template, status } : template))
        : [...current.configured, {
          id: templateId,
          title: current.legacy.find((template) => template.id === templateId)?.title,
          status,
          assigned_employee_ids: [],
        }];
      await this.writeSettingFromRosters(tx, next);
      return { id: templateId, status };
    });
  }

  deleteTemplate(templateId: string) {
    return this.db.$transaction(async (tx) => {
      await this.rows.releaseTemplate(tx, templateId);
      const snapshot = await loadSnapshot(tx);
      await this.writeSettingFromRosters(
        tx,
        snapshot.configured.filter((template) => template.id !== templateId),
      );
      await tx.schedule_templates.update({ where: { id: templateId }, data: { deleted_at: new Date() } });
      return { id: templateId };
    });
  }

  /** Writes the setting back with rosters read from the relational store. */
  private async writeSettingFromRosters(tx: Tx, templates: ScheduleTemplateLike[]) {
    const synced = await this.rows.syncSettingRosters(tx, templates);
    await tx.system_settings.upsert({
      where: { key: SETTING_KEY },
      create: { key: SETTING_KEY, value: JSON.stringify(synced), type: 'json' },
      update: { value: JSON.stringify(synced), updated_at: new Date() },
    });
    return synced;
  }
}

export const scheduleTemplateService = new ScheduleTemplateService();
