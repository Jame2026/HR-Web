import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { assertRecordAccess, employeeScopeWhere, getModuleAccess, requireModuleAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { serializeModelRow } from '../../../services/model-fields.js';
import { scheduleTemplateService, ScheduleTemplateService } from '../services/schedule-template.service.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';

const uuid = z.string().uuid();
const MAX_SETTING_BYTES = 1_000_000;
const SETTINGS: Record<string, string> = { schedule_templates: 'shifts', overtime_types: 'attendance' };

function settingKey(raw: string) {
  if (!Object.hasOwn(SETTINGS, raw)) throw new NotFoundError('Unknown attendance setting');
  return raw;
}
function assertCompanyWide(access: ModuleAccess) {
  if (!access.global && access.branchId) throw new ForbiddenError('Company-wide access is required to change this setting');
}

export class ScheduleTemplateController extends BaseController {
  constructor(private service: ScheduleTemplateService = scheduleTemplateService) { super(); }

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
      const value = JSON.stringify(req.body.value);
      if (Buffer.byteLength(value) > MAX_SETTING_BYTES) throw new ValidationError('Setting is too large');
      await this.service.saveSetting(key, value);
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
      return this.ok(res, { schedule_template_id: await this.service.getEmployeeTemplateId(employee.id) });
    } catch (error) { next(error); }
  };

  setEmployeeTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = uuid.safeParse(req.params.employeeId as string);
      const body = z.object({ templateId: z.string().min(1).max(200).nullable() }).strict().safeParse(req.body);
      if (!employeeId.success) throw new ValidationError('Invalid employee ID');
      if (!body.success) throw new ValidationError('Invalid working schedule');
      const access = await requireModuleAccess(req, 'employees');
      const employee = await this.service.findScheduleEmployee(employeeId.data);
      if (!employee) throw new NotFoundError('Employee not found');
      assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: false });
      return this.ok(res, await this.service.setEmployeeTemplate(employee.id, body.data.templateId));
    } catch (error) { next(error); }
  };

  replaceAssignments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse((req.params.id as string));
      if (!id.success) throw new ValidationError('Invalid template ID');
      const parsed = z.object({ employeeIds: z.array(uuid).max(5000) }).strict().safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid employee assignments', parsed.error.flatten());
      const access = await requireModuleAccess(req, 'shifts');
      const template = await this.service.findTemplate(id.data);
      if (!template) throw new NotFoundError('Schedule template not found');
      const employeeIds = [...new Set(parsed.data.employeeIds)];
      const employees = await this.service.findEmployees(employeeIds);
      if (employees.length !== employeeIds.length) throw new ValidationError('An assigned employee does not exist');
      if (!access.global && access.branchId && employees.some((employee) => employee.branch_id !== access.branchId)) throw new ForbiddenError('Employees from another branch cannot be assigned');
      if (!access.global && access.branchId && await this.service.countForeignAssignments(template.id, access.branchId)) throw new ForbiddenError('Template has assignments in another branch');
      await this.service.replaceAssignments(template.id, employeeIds);
      return this.ok(res, { count: employeeIds.length });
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

  myRecords = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ from: z.iso.date().optional(), to: z.iso.date().optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('from and to must be YYYY-MM-DD');
      if (!req.user?.employeeId) return this.ok(res, []);
      const rows = await this.service.findMyRecords(req.user.employeeId, query.data.from, query.data.to);
      return this.ok(res, rows.map((row) => serializeModelRow('attendance_records', row as unknown as Record<string, unknown>)));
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

export const scheduleTemplateController = new ScheduleTemplateController();
