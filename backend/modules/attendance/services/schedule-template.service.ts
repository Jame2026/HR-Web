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
  type AssignmentPeriod,
} from './schedule-template-assignments.service.js';
import { applyJsonTemplatePeriod } from './schedule-template-json-periods.js';
import { loadTemplateShiftSource, syncEmployeeShiftFromTemplate } from './schedule-template-shift.js';
import {
  configuredTemplates,
  countForeignAssignments,
  findEmployees,
  findMyRecords,
  findMyShifts,
  findScheduleEmployee,
  findShiftForSchedule,
  findTemplate,
  getEmployeeTemplateAssignment,
  getEmployeeTemplateId,
  getScheduleMatrix,
  listAssignments,
  listTemplateNames,
  listTemplates,
  loadSnapshot,
} from './schedule-template-queries.js';
import {
  applyBulkJsonPeriods,
  assertUniqueTemplateIds,
  assertValidPeriod,
  mergeIncomingTemplates,
  syncChangedTemplateShifts,
  uniqueIds,
} from './schedule-template-sync.helpers.js';

const SETTING_KEY = 'schedule_templates';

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

  readonly listTemplates = listTemplates;
  readonly listTemplateNames = listTemplateNames;
  readonly listAssignments = listAssignments;
  readonly findScheduleEmployee = findScheduleEmployee;
  readonly getEmployeeTemplateAssignment = getEmployeeTemplateAssignment;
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

  async saveSetting(key: string, value: string) {
    if (key !== SETTING_KEY) {
      return this.db.system_settings.upsert({
        where: { key },
        create: { key, value, type: 'json' },
        update: { value, updated_at: new Date() },
      });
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
      const merged = mergeIncomingTemplates(templates, storedById);

      await assertNoSnapshotConflicts(tx, merged);
      const settingOnly = merged.filter((template) => !isUuid(template.id) && isActiveTemplate(template));
      await assertNoRosterConflicts(tx, uniqueIds(settingOnly.flatMap((template) => template.assigned_employee_ids)));

      const next = merged.map((template) => ({
        ...template,
        total_employee: isActiveTemplate(template) ? uniqueIds(template.assigned_employee_ids).length : 0,
      }));
      const withPeriods = applyBulkJsonPeriods(next, storedById);
      const synced = await this.rows.syncSettingRosters(tx, withPeriods);
      const saved = await tx.system_settings.upsert({
        where: { key },
        create: { key, value: JSON.stringify(synced), type: 'json' },
        update: { value: JSON.stringify(synced), updated_at: new Date() },
      });
      await syncChangedTemplateShifts(tx, snapshot.configured, synced);
      return saved;
    });
    cacheService.invalidatePrefix('http:');
    return result;
  }

  async setEmployeeTemplate(employeeId: string, templateId: string | null, period?: AssignmentPeriod) {
    assertValidPeriod(period);
    const result = await this.db.$transaction(async (tx) => {
      const employee = await tx.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true } });
      if (!employee) throw new NotFoundError('Employee not found');

      const snapshot = await loadSnapshot(tx);
      const selected = templateId
        ? [...snapshot.configured, ...snapshot.legacy].find((template) => template.id === templateId)
        : null;
      if (templateId && !selected) throw new NotFoundError('Working schedule not found');
      if (selected && !isActiveTemplate(selected)) throw new ValidationError('Working schedule is disabled');

      await this.rows.releaseEmployee(tx, employeeId, period?.effectiveFrom, period?.effectiveTo ?? null);
      if (selected && isUuid(selected.id)) {
        await this.rows.replaceRosters(tx, [{
          templateId: selected.id,
          employeeIds: [employeeId],
          isActive: true,
          effectiveFrom: period?.effectiveFrom,
          effectiveTo: period?.effectiveTo ?? null,
        }]);
      }
      const nextConfigured = applyJsonTemplatePeriod(
        snapshot.configured,
        employeeId,
        selected && !isUuid(selected.id) ? selected.id : null,
        period,
      );
      const synced = await this.writeSettingFromRosters(tx, nextConfigured);
      const applied = selected && synced.some((template) => template.id === selected.id && uniqueIds(template.assigned_employee_ids).includes(employeeId));
      const shiftSource = selected ? await loadTemplateShiftSource(tx, selected) : null;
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

  async replaceAssignments(templateId: string, employeeIds: string[], period?: AssignmentPeriod) {
    assertValidPeriod(period);
    const result = await this.db.$transaction(async (tx) => {
      const template = await tx.schedule_templates.findFirst({ where: { id: templateId, deleted_at: null }, select: { id: true, status: true } });
      if (!template) throw new NotFoundError('Schedule template not found');
      const before = await loadSnapshot(tx);
      const ids = [...new Set(employeeIds)];
      const active = template.status !== 'Disabled';
      if (active && !period?.effectiveFrom) await assertNoRosterConflicts(tx, ids, { currentTemplateId: templateId });
      await this.rows.replaceRosters(tx, [{
        templateId,
        employeeIds: ids,
        isActive: active,
        effectiveFrom: period?.effectiveFrom,
        effectiveTo: period?.effectiveTo ?? null,
      }]);
      const snapshot = await loadSnapshot(tx);
      const synced = await this.writeSettingFromRosters(tx, snapshot.configured);
      await syncChangedTemplateShifts(tx, [...before.configured, ...before.legacy], synced);
      return { count: active ? ids.length : 0 };
    });
    cacheService.invalidatePrefix('http:');
    return result;
  }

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
