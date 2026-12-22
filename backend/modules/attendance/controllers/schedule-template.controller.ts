import type { Request, Response, NextFunction } from 'express';
import { loadScheduleOverrides } from '../services/daily-overrides.js';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, getModuleAccess, requireModuleAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { serializeModelRow } from '../../../services/model-fields.js';
import { scheduleTemplateService, ScheduleTemplateService } from '../services/schedule-template.service.js';
import {
  conflictErrorFor,
  isUniqueViolation,
} from '../services/schedule-template-conflicts.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';

const uuid = z.uuid();
const MAX_SETTING_BYTES = 1_000_000;
const MAX_ASSIGNED_EMPLOYEES = 5000;
const SETTINGS: Record<string, string> = { schedule_templates: 'shifts', overtime_types: 'attendance' };

const scheduleTemplateSchema = z.object({
  id: z.string().min(1).max(200),
  title: z.string().max(200).optional(),
  status: z.enum(['Active', 'Disabled']).optional(),
  assigned_employee_ids: z.array(z.string().min(1)).max(MAX_ASSIGNED_EMPLOYEES).optional(),
}).loose();

const scheduleTemplatesSchema = z.array(scheduleTemplateSchema).max(MAX_ASSIGNED_EMPLOYEES);

const idsSchema = z.object({
  employeeIds: z.array(uuid).max(MAX_ASSIGNED_EMPLOYEES),
  effectiveFrom: z.iso.date().optional(),
  effectiveTo: z.iso.date().nullable().optional(),
}).strict();
const templateSchema = z.object({
  templateId: z.string().min(1).max(200).nullable(),
  effectiveFrom: z.iso.date().optional(),
  effectiveTo: z.iso.date().nullable().optional(),
}).strict();
const scheduleOverrideSchema = z.discriminatedUnion('kind', [
  z.object({ employeeId: uuid, date: z.iso.date(), kind: z.literal('shift'), shiftId: uuid }).strict(),
  z.object({ employeeId: uuid, date: z.iso.date(), kind: z.literal('off') }).strict(),
  z.object({ employeeId: uuid, date: z.iso.date(), kind: z.literal('clear') }).strict(),
]);

function settingKey(raw: string) {
  if (!Object.hasOwn(SETTINGS, raw)) throw new NotFoundError('Unknown attendance setting');
  return raw;
}
function assertCompanyWide(access: ModuleAccess) {
  if (!access.global && access.branchId) throw new ForbiddenError('Company-wide access is required to change this setting');
}

async function withConflictMapping<T>(employeeIds: string[], run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const conflict = await conflictErrorFor(prisma, employeeIds);
    if (!conflict) throw error;
    throw conflict;
  }
}

export class ScheduleTemplateController extends BaseController {
  constructor(private readonly service: ScheduleTemplateService = scheduleTemplateService) { super(); }

  getSetting = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = settingKey((req.params.key as string));
      const row = await this.service.getSetting(key);
      return this.ok(res, { key, value: row?.value ?? null, updated_at: row?.updated_at ?? null });
    } catch (error) { next(error); }
  };

  saveSetting = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = settingKey((req.params.key as string));
      assertCompanyWide(await requireModuleAccess(req, SETTINGS[key]));
      if (key === 'schedule_templates') {
        const parsed = scheduleTemplatesSchema.safeParse(req.body.value);
        if (!parsed.success) throw new ValidationError('Invalid schedule templates', z.flattenError(parsed.error));
      }
      const value = JSON.stringify(req.body.value);
      if (Buffer.byteLength(value) > MAX_SETTING_BYTES) throw new ValidationError('Setting is too large');
      const assigned = key === 'schedule_templates' ? collectAssigned(req.body.value) : [];
      await withConflictMapping(assigned, () => this.service.saveSetting(key, value));
      return this.ok(res, { key });
    } catch (error) { next(error); }
  };

  listTemplates = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await this.service.listTemplates()); } catch (error) { next(error); }
  };

  listTemplateNames = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await this.service.listTemplateNames()); } catch (error) { next(error); }
  };

  listAssignments = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await this.service.listAssignments()); } catch (error) { next(error); }
  };

  getEmployeeTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = uuid.safeParse(req.params.employeeId as string);
      if (!employeeId.success) throw new ValidationError('Invalid employee ID');
      const access = await requireModuleAccess(req, 'employees');
      const employee = await this.service.findScheduleEmployee(employeeId.data);
      if (!employee) throw new NotFoundError('Employee not found');
      assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: false });
      return this.ok(res, await this.service.getEmployeeTemplateAssignment(employee.id));
    } catch (error) { next(error); }
  };

  setEmployeeTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = uuid.safeParse(req.params.employeeId as string);
      const body = templateSchema.safeParse(req.body);
      if (!employeeId.success) throw new ValidationError('Invalid employee ID');
      if (!body.success) throw new ValidationError('Invalid working schedule', z.flattenError(body.error));
      const access = await requireModuleAccess(req, 'employees');
      const employee = await this.service.findScheduleEmployee(employeeId.data);
      if (!employee) throw new NotFoundError('Employee not found');
      assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: false });
      const result = await withConflictMapping([employee.id], () => this.service.setEmployeeTemplate(
        employee.id,
        body.data.templateId,
        { effectiveFrom: body.data.effectiveFrom, effectiveTo: body.data.effectiveTo },
      ));
      return this.ok(res, result);
    } catch (error) { next(error); }
  };

  replaceAssignments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse((req.params.id as string));
      if (!id.success) throw new ValidationError('Invalid template ID');
      const parsed = idsSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid employee assignments', z.flattenError(parsed.error));
      const access = await requireModuleAccess(req, 'shifts');
      const template = await this.service.findTemplate(id.data);
      if (!template) throw new NotFoundError('Schedule template not found');
      const employeeIds = [...new Set(parsed.data.employeeIds)];
      const employees = await this.service.findEmployees(employeeIds);
      if (employees.length !== employeeIds.length) throw new ValidationError('An assigned employee does not exist');
      if (!access.global && access.branchId) {
        if (employees.some((employee) => employee.branch_id !== access.branchId)) throw new ForbiddenError('Employees from another branch cannot be assigned');
        if (await this.service.countForeignAssignments(template.id, access.branchId)) throw new ForbiddenError('Template has assignments in another branch');
      }
      const result = await withConflictMapping(employeeIds, () => this.service.replaceAssignments(
        template.id,
        employeeIds,
        { effectiveFrom: parsed.data.effectiveFrom, effectiveTo: parsed.data.effectiveTo },
      ));
      return this.ok(res, result);
    } catch (error) { next(error); }
  };

  setTemplateStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      assertCompanyWide(await requireModuleAccess(req, 'shifts'));
      const id = uuid.safeParse((req.params.id as string));
      const body = z.object({ status: z.enum(['Active', 'Disabled']) }).strict().safeParse(req.body);
      if (!id.success) throw new ValidationError('Invalid template ID');
      if (!body.success) throw new ValidationError('status must be Active or Disabled');
      return this.ok(res, await this.service.setTemplateStatus(id.data, body.data.status));
    } catch (error) { next(error); }
  };

  deleteTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      assertCompanyWide(await requireModuleAccess(req, 'shifts'));
      const id = uuid.safeParse((req.params.id as string));
      if (!id.success) throw new ValidationError('Invalid template ID');
      const template = await this.service.findTemplate(id.data);
      if (!template) throw new NotFoundError('Schedule template not found');
      await this.service.deleteTemplate(template.id);
      return this.ok(res, { id: template.id });
    } catch (error) { next(error); }
  };

  scheduleMatrix = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('month must be YYYY-MM');
      const access = await getModuleAccess(req, 'attendance');
      const [year, month] = query.data.month.split('-').map(Number);
      return this.ok(res, await this.service.getScheduleMatrix(access, year, month));
    } catch (error) { next(error); }
  };

  setScheduleOverride = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = scheduleOverrideSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid schedule update', z.flattenError(parsed.error));
      const access = await requireModuleAccess(req, 'shifts');
      const employee = await this.service.findScheduleEmployee(parsed.data.employeeId);
      if (!employee) throw new NotFoundError('Employee not found');
      assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: false });
      if (parsed.data.kind === 'shift') {
        const shift = await this.service.findShiftForSchedule(parsed.data.shiftId);
        if (!shift) throw new NotFoundError('Shift not found');
        if (!access.global && access.branchId && shift.branch_id && shift.branch_id !== access.branchId) {
          throw new ForbiddenError('Shift access to another branch is not permitted');
        }
      }
      return this.ok(res, await this.service.setScheduleOverride(parsed.data, req.user?.id ?? null));
    } catch (error) { next(error); }
  };

  myRecords = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ from: z.iso.date().optional(), to: z.iso.date().optional(), schedules: z.literal('1').optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('from and to must be YYYY-MM-DD');
      const { from, to, schedules } = query.data;
      if (!req.user?.employeeId) return this.ok(res, schedules ? { records: [], overrides: [] } : []);
      if (schedules && (!from || !to || from > to || Date.parse(to) - Date.parse(from) > 30 * 86400000)) {
        throw new ValidationError('Schedule history requires a range of up to 31 days');
      }
      const rows = await this.service.findMyRecords(req.user.employeeId, query.data.from, query.data.to);
      const records = rows.map((row) => serializeModelRow('attendance_records', row as unknown as Record<string, unknown>));
      if (!schedules || !from || !to) return this.ok(res, records);
      const overrides = await loadScheduleOverrides(prisma, req.user.employeeId, from, to);
      return this.ok(res, { records, overrides });
    } catch (error) { next(error); }
  };

  myShifts = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.employeeId) return this.ok(res, []);
      const rows = await this.service.findMyShifts(req.user.employeeId);
      return this.ok(res, rows.map(({ shifts, ...row }) => ({ ...row, shift: shifts ? serializeModelRow('shifts', shifts as unknown as Record<string, unknown>) : null })));
    } catch (error) { next(error); }
  };
}

function collectAssigned(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids = value.flatMap((template) => (
    template && typeof template === 'object' && Array.isArray((template as { assigned_employee_ids?: unknown[] }).assigned_employee_ids)
      ? (template as { assigned_employee_ids: unknown[] }).assigned_employee_ids
      : []
  ));
  return [...new Set(ids.filter((id): id is string => typeof id === 'string'))];
}

export const scheduleTemplateController = new ScheduleTemplateController();
