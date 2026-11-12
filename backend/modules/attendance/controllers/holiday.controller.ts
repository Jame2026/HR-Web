import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { holidayService, HolidayAccess } from '../services/holiday.service.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';

const yearSchema = z.coerce.number().int().min(2000).max(2100);
const uuidSchema = z.string().uuid();
const dateSchema = z.iso.date();
const holidaySchema = z.object({ date: dateSchema, name: z.string().trim().min(1).max(200), local_name: z.string().trim().max(200).nullable().optional(), year: yearSchema, is_paid: z.boolean(), branch_id: uuidSchema.nullable().optional() }).strict()
  .refine((value) => Number(value.date.slice(0, 4)) === value.year, { message: 'Year must match the holiday date', path: ['year'] });
const typeSchema = z.object({ code: z.string().trim().toUpperCase().min(1).max(20).regex(/^[A-Z0-9_-]+$/), name: z.string().trim().min(1).max(200), remark: z.string().trim().max(500).nullable().optional() }).strict();
const defaultTypes = [
  { code: 'NYD', name: "New Year's Day", remark: 'Gregorian New Year' },
  { code: 'KNY', name: 'Khmer New Year', remark: 'Cambodian New Year' },
  { code: 'IWD', name: "International Women's Day", remark: null },
  { code: 'PCH', name: 'Pchum Ben', remark: null },
];
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new ValidationError('Invalid holiday request', result.error.flatten());
  return result.data;
}
function serialize(row: { date: Date; [key: string]: unknown }) { return { ...row, date: row.date.toISOString().slice(0, 10) }; }
function assertManage(access: HolidayAccess, branchId: string | null) {
  if (!access.canManage || (!access.global && (!access.branchId || branchId !== access.branchId))) throw new ForbiddenError('Holiday management is not permitted for this branch');
}

export class HolidayController extends BaseController {
  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const year = parse(yearSchema, req.query.year ?? new Date().getFullYear());
      const access = await holidayService.scope(req.user!);
      return this.ok(res, (await holidayService.list(year, access)).map(serialize));
    } catch (error) { next(error); }
  };
  employeeCount = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await holidayService.scope(req.user!);
      return this.ok(res, { count: await holidayService.countEmployees(access, req.user!) });
    } catch (error) { next(error); }
  };
  listTypes = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await holidayService.listTypes()); } catch (error) { next(error); }
  };
  createDefaultTypes = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await holidayService.scope(req.user!);
      if (!access.canManage) throw new ForbiddenError();
      await holidayService.upsertDefaultTypes(defaultTypes);
      return this.ok(res, { count: defaultTypes.length });
    } catch (error) { next(error); }
  };
  createType = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const value = parse(typeSchema, req.body);
      const access = await holidayService.scope(req.user!);
      if (!access.canManage) throw new ForbiddenError();
      return this.created(res, await holidayService.createType(value));
    } catch (error) { next(error); }
  };
  updateType = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parse(uuidSchema, req.params.id), value = parse(typeSchema, req.body);
      const access = await holidayService.scope(req.user!);
      if (!access.canManage) throw new ForbiddenError();
      return this.ok(res, await holidayService.updateType(id, value));
    } catch (error) { next(error); }
  };
  deleteType = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parse(uuidSchema, req.params.id), access = await holidayService.scope(req.user!);
      if (!access.canManage) throw new ForbiddenError();
      await holidayService.deleteType(id);
      return this.ok(res, { id });
    } catch (error) { next(error); }
  };
  sync = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = parse(z.object({ year: yearSchema, branch_id: uuidSchema.nullable(), holidays: z.array(holidaySchema).min(1).max(80) }).strict(), req.body);
      const access = await holidayService.scope(req.user!);
      assertManage(access, input.branch_id);
      if (input.holidays.some((row) => row.year !== input.year || row.branch_id !== input.branch_id)) throw new ValidationError('Holiday year and branch must match the sync request');
      const dates = input.holidays.map((row) => row.date);
      if (new Set(dates).size !== dates.length) throw new ValidationError('Holiday dates must be unique');
      await holidayService.sync(input);
      return this.ok(res, { count: input.holidays.length });
    } catch (error) { next(error); }
  };
  copyYear = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = parse(z.object({ fromYear: yearSchema, toYear: yearSchema }).strict(), req.body);
      if (input.fromYear === input.toYear) throw new ValidationError('Target year must differ from source year');
      const access = await holidayService.scope(req.user!);
      if (!access.canManage) throw new ForbiddenError();
      return this.ok(res, { count: await holidayService.copyYear(input.fromYear, input.toYear, access) });
    } catch (error) { next(error); }
  };
  deleteYear = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const year = parse(yearSchema, req.params.year), access = await holidayService.scope(req.user!);
      if (!access.canManage || (!access.global && !access.branchId)) throw new ForbiddenError();
      const result = await holidayService.deleteYear(year, access);
      return this.ok(res, { count: result.count });
    } catch (error) { next(error); }
  };
  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const value = parse(holidaySchema, req.body), access = await holidayService.scope(req.user!);
      assertManage(access, value.branch_id ?? null);
      return this.created(res, serialize(await holidayService.createHoliday(value)));
    } catch (error) { next(error); }
  };
  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parse(uuidSchema, req.params.id), value = parse(holidaySchema, req.body), access = await holidayService.scope(req.user!);
      const existing = await holidayService.findHoliday(id);
      if (!existing || existing.deleted_at) throw new NotFoundError('Holiday not found');
      assertManage(access, existing.branch_id);
      assertManage(access, value.branch_id ?? null);
      return this.ok(res, serialize(await holidayService.updateHoliday(id, value)));
    } catch (error) { next(error); }
  };
  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parse(uuidSchema, req.params.id), access = await holidayService.scope(req.user!);
      const existing = await holidayService.findHoliday(id);
      if (!existing || existing.deleted_at) throw new NotFoundError('Holiday not found');
      assertManage(access, existing.branch_id);
      await holidayService.deleteHoliday(id);
      return this.ok(res, { id });
    } catch (error) { next(error); }
  };
}

export const holidayController = new HolidayController();
