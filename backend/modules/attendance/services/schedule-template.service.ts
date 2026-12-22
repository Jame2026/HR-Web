import { prisma } from '../../../config/database.js';
import { cacheService } from '../../../services/cache.service.js';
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
  loadTemplateShiftSource,
  pickPrimaryTemplateShiftCode,
  syncEmployeeShiftFromTemplate,
} from './schedule-template-shift.js';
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

async function syncChangedTemplateShifts(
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
  const allEmpIds = new Set([...prevByEmp.keys(), ...nextByEmp.keys()]);
  const affected: Array<{ employeeId: string; template: ScheduleTemplateLike | null }> = [];
  for (const employeeId of allEmpIds) {
    const prev = prevByEmp.get(employeeId) ?? null;
    const next = nextByEmp.get(employeeId) ?? null;
    if (
      prev?.id === next?.id
      && pickPrimaryTemplateShiftCode(prev) === pickPrimaryTemplateShiftCode(next)
    ) {
      continue;
    }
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

    const result = await this.db.$transaction(async (tx) => {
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
      const saved = await tx.system_settings.upsert({
        where: { key },
        create: { key, value: JSON.stringify(next), type: 'json' },
        update: { value: JSON.stringify(next), updated_at: new Date() },
      });
      await syncChangedTemplateShifts(tx, snapshot.configured, next);
      return saved;
    });
    cacheService.invalidatePrefix('http:');
    return result;
  }

  /**
   * Assigns one employee to (at most) one template.
   *
   * Releasing first keeps this idempotent. The previous version also rewrote
   * every other template inside the JSON setting, so a stale browser copy could
   * drop other employees from their templates.
   */
  async setEmployeeTemplate(employeeId: string, templateId: string | null) {
    const result = await this.db.$transaction(async (tx) => {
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
      // Update setting-only (`st-...`) template rosters directly; relational templates are synced from DB rows below.
      const nextConfigured = snapshot.configured.map((template) => {
        if (isUuid(template.id)) return template;
        const withoutEmployee = uniqueIds(template.assigned_employee_ids).filter((id) => id !== employeeId);
        const nextIds = selected && template.id === selected.id
          ? [...withoutEmployee, employeeId]
          : withoutEmployee;
        return { ...template, assigned_employee_ids: nextIds, total_employee: nextIds.length };
      });
      const synced = await this.writeSettingFromRosters(tx, nextConfigured);
      const applied = selected && synced.some((template) => template.id === selected.id && uniqueIds(template.assigned_employee_ids).includes(employeeId));
      const shiftSource = selected
        ? await loadTemplateShiftSource(tx, selected)
        : null;
      const { shift_id } = await syncEmployeeShiftFromTemplate(tx, employeeId, shiftSource);
      return { employee_id: employeeId, schedule_template_id: applied ? selected?.id ?? null : null, shift_id };
    });
    cacheService.invalidatePrefix('http:');
    return result;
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
  async replaceAssignments(templateId: string, employeeIds: string[]) {
    const result = await this.db.$transaction(async (tx) => {
      const template = await tx.schedule_templates.findFirst({ where: { id: templateId, deleted_at: null }, select: { id: true, status: true } });
      if (!template) throw new NotFoundError('Schedule template not found');
      const before = await loadSnapshot(tx);
      const ids = [...new Set(employeeIds)];
      const active = template.status !== 'Disabled';
      if (active) await assertNoRosterConflicts(tx, ids, { currentTemplateId: templateId });
      await this.rows.replaceRosters(tx, [{ templateId, employeeIds: ids, isActive: active }]);
      const snapshot = await loadSnapshot(tx);
      const synced = await this.writeSettingFromRosters(tx, snapshot.configured);
      await syncChangedTemplateShifts(tx, [...before.configured, ...before.legacy], synced);
      return { count: active ? ids.length : 0 };
    });
    cacheService.invalidatePrefix('http:');
    return result;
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

    const result = await this.db.$transaction(async (tx) => {
      const before = await loadSnapshot(tx);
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
      const synced = await this.writeSettingFromRosters(tx, next);
      await syncChangedTemplateShifts(tx, [...before.configured, ...before.legacy], synced);
      return { id: templateId, status };
    });
    cacheService.invalidatePrefix('http:');
    return result;
  }

  async deleteTemplate(templateId: string) {
    const result = await this.db.$transaction(async (tx) => {
      const before = await loadSnapshot(tx);
      await this.rows.releaseTemplate(tx, templateId);
      const snapshot = await loadSnapshot(tx);
      const synced = await this.writeSettingFromRosters(
        tx,
        snapshot.configured.filter((template) => template.id !== templateId),
      );
      await syncChangedTemplateShifts(tx, [...before.configured, ...before.legacy], synced);
      await tx.schedule_templates.update({ where: { id: templateId }, data: { deleted_at: new Date() } });
      return { id: templateId };
    });
    cacheService.invalidatePrefix('http:');
    return result;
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
