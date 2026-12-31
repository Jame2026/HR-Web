import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { requireModuleAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { shiftService, ShiftService } from '../services/shift.service.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';

const uuid = z.uuid();
const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/);
const shiftSchema = z.object({
  name: z.string().trim().min(1).max(200), branch_id: uuid.nullable().optional(), department: z.string().trim().max(200).nullable().optional(),
  start_time: clock, end_time: clock, shift_date: z.iso.date(), capacity: z.number().int().min(1).max(10000).nullable().optional(),
  color: z.string().trim().max(32).nullable().optional(), notes: z.string().max(20000).nullable().optional(), required_hours: z.number().min(0).max(24).nullable().optional(),
  late_grace_minutes: z.number().int().min(0).max(1440).nullable().optional(), early_leave_grace_minutes: z.number().int().min(0).max(1440).nullable().optional(),
  // Omitted keeps the stored break, null uses the site or company break, two equal times mean no break.
  break_start: clock.nullable().optional(), break_end: clock.nullable().optional(),
}).strict();
type ShiftInput = z.infer<typeof shiftSchema>;
const asTime = (value: string) => {
  const timeValue = value.length === 5 ? `${value}:00` : value;
  return new Date(`1970-01-01T${timeValue}Z`);
};
const asDate = (value: string) => new Date(`${value}T00:00:00.000Z`);
const time = (value: Date | null) => value?.toISOString().slice(11, 19) ?? null;
const minuteOfDay = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
const minutesAfter = (from: string, to: string) => (minuteOfDay(to) - minuteOfDay(from) + 1440) % 1440;

function breakData({ break_start, break_end, start_time, end_time }: ShiftInput) {
  if (break_start === undefined && break_end === undefined) return {};
  if (break_start === undefined || break_end === undefined || (break_start === null) !== (break_end === null)) {
    throw new ValidationError('A break needs both a start and an end time');
  }
  const length = break_start && break_end ? minutesAfter(break_start, break_end) : 0;
  if (length && minutesAfter(start_time, break_start!) + length > minutesAfter(start_time, end_time)) {
    throw new ValidationError('The break must be inside the shift hours');
  }
  return { break_start: break_start ? asTime(break_start) : null, break_end: break_end ? asTime(break_end) : null };
}
function toData(input: ShiftInput) {
  return {
    ...breakData(input),
    name: input.name, branch_id: input.branch_id ?? null, department: input.department ?? null,
    start_time: asTime(input.start_time), end_time: asTime(input.end_time), shift_date: asDate(input.shift_date),
    capacity: input.capacity ?? 1, color: input.color ?? null, notes: input.notes ?? null,
    ...(input.required_hours != null ? { required_hours: input.required_hours } : {}),
    ...(input.late_grace_minutes != null ? { late_grace_minutes: input.late_grace_minutes } : {}),
    ...(input.early_leave_grace_minutes != null ? { early_leave_grace_minutes: input.early_leave_grace_minutes } : {}),
  };
}
function serialize<T extends { start_time: Date; end_time: Date; shift_date: Date; break_start: Date | null; break_end: Date | null; required_hours: unknown }>(row: T) {
  return { ...row, start_time: time(row.start_time), end_time: time(row.end_time), break_start: time(row.break_start), break_end: time(row.break_end), shift_date: row.shift_date.toISOString().slice(0, 10), required_hours: row.required_hours == null ? null : Number(row.required_hours) };
}
function assertBranch(access: ModuleAccess, branchId: string | null | undefined) {
  if (access.global || !access.branchId) return;
  if (!branchId || branchId !== access.branchId) throw new ForbiddenError('Shift access to another branch is not permitted');
}
function assertShiftRows(access: ModuleAccess, rows: Array<{ id: string; branch_id: string | null }>, requestedIds: string[]) {
  if (rows.length !== new Set(requestedIds).size) throw new NotFoundError('Shift not found');
  for (const row of rows) assertBranch(access, row.branch_id);
}
const shiftListQuery = z.object({ branchId: uuid.optional(), scope: z.enum(['master', 'report']).optional(), from: z.iso.date().optional(), to: z.iso.date().optional(), includeDeleted: z.enum(['true', 'false']).optional() }).strict();
function parseShiftListQuery(query: Request['query']) {
  const parsed = shiftListQuery.safeParse(query);
  if (!parsed.success) throw new ValidationError('Invalid shift filters');
  const filters = parsed.data;
  if (filters.from && filters.to && filters.from > filters.to) throw new ValidationError('Shift date range is invalid');
  if ((filters.from || filters.to || filters.includeDeleted === 'true') && filters.scope !== 'report') throw new ValidationError('Report filters require scope=report');
  return filters;
}

export class ShiftController {
  constructor(private readonly service: ShiftService = shiftService) {}

  setEmployeeAssignment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = uuid.safeParse(req.params.employeeId);
      const shiftId = req.body.shiftId == null || req.body.shiftId === '' ? null : uuid.safeParse(req.body.shiftId);
      if (!employeeId.success || (shiftId && !shiftId.success)) throw new ValidationError('Invalid employee or shift ID');
      const id = shiftId ? shiftId.data : null;
      const access = await requireModuleAccess(req, 'shifts');
      const employee = await this.service.findEmployee(employeeId.data);
      if (!employee) throw new NotFoundError('Employee not found');
      assertBranch(access, employee.branch_id);
      if (id) {
        const shifts = await this.service.findShifts([id]);
        assertShiftRows(access, shifts, [id]);
      }
      return res.json({ success: true, data: await this.service.setEmployeeAssignment(employeeId.data, id) });
    } catch (error) { next(error); }
  };

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filters = parseShiftListQuery(req.query);
      const reportScope = filters.scope === 'report';
      const includeDeleted = filters.includeDeleted === 'true';
      const access = await requireModuleAccess(req, reportScope ? 'reports' : 'shifts');
      const branchId = filters.scope === 'master' ? null : (filters.branchId || access.branchId);
      if (!reportScope && filters.scope !== 'master' && !branchId) throw new ValidationError('branchId is required');
      if (branchId) assertBranch(access, branchId);
      const where = filters.from || filters.to ? { shift_date: { ...(filters.from ? { gte: asDate(filters.from) } : {}), ...(filters.to ? { lte: asDate(filters.to) } : {}) } } : {};
      const result = await this.service.list(branchId, where, filters.scope === 'master', includeDeleted);
      return res.json({ success: true, data: { shifts: result.shifts.map(serialize), assignments: result.assignments } });
    } catch (error) { next(error); }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = shiftSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid shift', z.flattenError(parsed.error));
      const access = await requireModuleAccess(req, 'shifts');
      assertBranch(access, parsed.data.branch_id);
      const row = await this.service.create(toData(parsed.data));
      return res.status(201).json({ success: true, data: serialize(row) });
    } catch (error) { next(error); }
  };

  bulkDelete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = z.object({ ids: z.array(uuid).min(1).max(500) }).strict().safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid shift IDs', z.flattenError(parsed.error));
      const access = await requireModuleAccess(req, 'shifts');
      const ids = [...new Set(parsed.data.ids)];
      const rows = await this.service.findShifts(ids);
      assertShiftRows(access, rows, ids);
      return res.json({ success: true, data: await this.service.deleteMany(ids) });
    } catch (error) { next(error); }
  };

  copyWeek = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({ shifts: z.array(shiftSchema.extend({ sourceId: uuid })).min(1).max(500), assignments: z.array(z.object({ shift_id: uuid, employee_id: uuid }).strict()).max(5000).default([]) }).strict();
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid shift copy request', z.flattenError(parsed.error));
      const input = parsed.data;
      const access = await requireModuleAccess(req, 'shifts');
      const sourceIds = input.shifts.map((shift) => shift.sourceId);
      const sourceIdSet = new Set(sourceIds);
      if (sourceIdSet.size !== sourceIds.length) throw new ValidationError('Duplicate source shift IDs');
      const sources = await this.service.findShifts(sourceIds);
      assertShiftRows(access, sources, sourceIds);
      for (const shift of input.shifts) assertBranch(access, shift.branch_id);
      const assignments = input.assignments.filter((assignment) => sourceIdSet.has(assignment.shift_id));
      const employeeIds = [...new Set(assignments.map((assignment) => assignment.employee_id))];
      if (employeeIds.length) {
        const employees = await this.service.findEmployees(employeeIds);
        if (employees.length !== employeeIds.length) throw new ValidationError('An assigned employee does not exist');
        for (const employee of employees) assertBranch(access, employee.branch_id);
      }
      const created = await this.service.copyWeek(input.shifts.map(({ sourceId, ...shift }) => {
        const date = asDate(shift.shift_date); date.setUTCDate(date.getUTCDate() + 7);
        return { sourceId, data: { ...toData(shift), shift_date: date } };
      }), assignments);
      return res.json({ success: true, data: created.map(serialize) });
    } catch (error) { next(error); }
  };

  deleteAssignment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.assignmentId);
      if (!id.success) throw new ValidationError('Invalid assignment ID');
      const access = await requireModuleAccess(req, 'shifts');
      const assignment = await this.service.findAssignment(id.data);
      if (!assignment) throw new NotFoundError('Shift assignment not found');
      assertBranch(access, assignment.shifts.branch_id);
      await this.service.deleteAssignment(assignment.id);
      return res.json({ success: true, data: { id: assignment.id } });
    } catch (error) { next(error); }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.shiftId);
      const parsed = shiftSchema.safeParse(req.body);
      if (!id.success) throw new ValidationError('Invalid shift ID');
      if (!parsed.success) throw new ValidationError('Invalid shift', z.flattenError(parsed.error));
      const access = await requireModuleAccess(req, 'shifts');
      const rows = await this.service.findShifts([id.data]);
      assertShiftRows(access, rows, [id.data]);
      assertBranch(access, parsed.data.branch_id);
      const row = await this.service.update(id.data, toData(parsed.data));
      return res.json({ success: true, data: serialize(row) });
    } catch (error) { next(error); }
  };

  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.shiftId);
      if (!id.success) throw new ValidationError('Invalid shift ID');
      const access = await requireModuleAccess(req, 'shifts');
      const rows = await this.service.findShifts([id.data]);
      assertShiftRows(access, rows, [id.data]);
      await this.service.update(id.data, { deleted_at: new Date() });
      return res.json({ success: true, data: { id: id.data } });
    } catch (error) { next(error); }
  };

  addAssignments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.shiftId);
      const parsed = z.object({ employeeIds: z.array(uuid).min(1).max(500) }).strict().safeParse(req.body);
      if (!id.success) throw new ValidationError('Invalid shift ID');
      if (!parsed.success) throw new ValidationError('Invalid employee IDs', z.flattenError(parsed.error));
      const access = await requireModuleAccess(req, 'shifts');
      const [shift] = await this.service.findShifts([id.data]);
      if (!shift) throw new NotFoundError('Shift not found');
      assertBranch(access, shift.branch_id);
      const requested = [...new Set(parsed.data.employeeIds)];
      const employees = await this.service.findEmployees(requested);
      if (employees.length !== requested.length) throw new ValidationError('An assigned employee does not exist');
      for (const employee of employees) assertBranch(access, employee.branch_id);
      return res.json({ success: true, data: await this.service.addUpToCapacity(shift.id, shift.capacity || 1, requested) });
    } catch (error) { next(error); }
  };
}

export const shiftController = new ShiftController();
