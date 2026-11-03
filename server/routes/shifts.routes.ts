import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { requireModuleAccess, type ModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { employeeShiftController } from '../controllers/employee-shift.controller.js';

/** Shift scheduling, mounted at /reference/managed-shifts. Requires the 'shifts' module (module + branch rule). */
const router = Router();
router.use(authenticate);

const uuid = z.string().uuid();
router.get('/employee/:employeeId', employeeShiftController.get);
router.put('/employee/:employeeId/assignment', async (req, res, next) => {
  try {
    const employeeId = uuid.parse(req.params.employeeId);
    const shiftId = req.body.shiftId == null || req.body.shiftId === '' ? null : uuid.parse(req.body.shiftId);
    const access = await requireModuleAccess(req, 'shifts');
    const employee = await prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true, branch_id: true } });
    if (!employee) throw new NotFoundError('Employee not found');
    assertBranch(access, employee.branch_id);
    if (shiftId) await loadShifts(access, [shiftId]);
    const assignment = await prisma.$transaction(async (tx) => {
      await tx.shift_assignments.updateMany({ where: { employee_id: employeeId, deleted_at: null }, data: { deleted_at: new Date() } });
      return shiftId ? tx.shift_assignments.create({ data: { employee_id: employeeId, shift_id: shiftId, status: 'scheduled' } }) : null;
    });
    res.json({ success: true, data: assignment });
  } catch (error) { next(error); }
});
const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/);
const shiftSchema = z.object({
  name: z.string().trim().min(1).max(200),
  branch_id: uuid.nullable().optional(),
  department: z.string().trim().max(200).nullable().optional(),
  start_time: clock,
  end_time: clock,
  shift_date: z.iso.date(),
  capacity: z.number().int().min(1).max(10000).nullable().optional(),
  color: z.string().trim().max(32).nullable().optional(),
  notes: z.string().max(20000).nullable().optional(),
  required_hours: z.number().min(0).max(24).nullable().optional(),
  late_grace_minutes: z.number().int().min(0).max(1440).nullable().optional(),
  early_leave_grace_minutes: z.number().int().min(0).max(1440).nullable().optional(),
}).strict();
type ShiftInput = z.infer<typeof shiftSchema>;

const asTime = (value: string) => new Date(`1970-01-01T${value.length === 5 ? `${value}:00` : value}Z`);
const asDate = (value: string) => new Date(`${value}T00:00:00.000Z`);
const time = (value: Date | null) => (value ? value.toISOString().slice(11, 19) : null);

function toData(input: ShiftInput) {
  return {
    name: input.name, branch_id: input.branch_id ?? null, department: input.department ?? null,
    start_time: asTime(input.start_time), end_time: asTime(input.end_time), shift_date: asDate(input.shift_date),
    capacity: input.capacity ?? 1, color: input.color ?? null, notes: input.notes ?? null,
    ...(input.required_hours != null ? { required_hours: input.required_hours } : {}),
    ...(input.late_grace_minutes != null ? { late_grace_minutes: input.late_grace_minutes } : {}),
    ...(input.early_leave_grace_minutes != null ? { early_leave_grace_minutes: input.early_leave_grace_minutes } : {}),
  };
}

/** Same wire format the client received from Supabase: HH:MM:SS times, YYYY-MM-DD dates, numeric hours. */
function serialize<T extends { start_time: Date; end_time: Date; shift_date: Date; break_start: Date | null; break_end: Date | null; required_hours: unknown }>(row: T) {
  return {
    ...row,
    start_time: time(row.start_time), end_time: time(row.end_time),
    break_start: time(row.break_start), break_end: time(row.break_end),
    shift_date: row.shift_date.toISOString().slice(0, 10),
    required_hours: row.required_hours == null ? null : Number(row.required_hours),
  };
}

/** Branch-bound callers may only touch their branch; company-wide (no branch) shifts need a company-wide role. */
function assertBranch(access: ModuleAccess, branchId: string | null | undefined) {
  if (access.global || !access.branchId) return;
  if (!branchId || branchId !== access.branchId) throw new ForbiddenError('Shift access to another branch is not permitted');
}

async function loadShifts(access: ModuleAccess, ids: string[]) {
  const rows = await prisma.shifts.findMany({ where: { id: { in: ids }, deleted_at: null }, select: { id: true, branch_id: true, capacity: true } });
  if (rows.length !== new Set(ids).size) throw new NotFoundError('Shift not found');
  for (const row of rows) assertBranch(access, row.branch_id);
  return rows;
}

router.get('/', async (req, res, next) => {
  try {
    const query = z.object({
      branchId: uuid.optional(), scope: z.enum(['master', 'report']).optional(),
      from: z.iso.date().optional(), to: z.iso.date().optional(), includeDeleted: z.enum(['true', 'false']).optional(),
    }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid shift filters');
    if (query.data.from && query.data.to && query.data.from > query.data.to) throw new ValidationError('Shift date range is invalid');
    const reportScope = query.data.scope === 'report';
    const includeDeleted = query.data.includeDeleted === 'true';
    if ((query.data.from || query.data.to || includeDeleted) && !reportScope) throw new ValidationError('Report filters require scope=report');
    if (includeDeleted && !reportScope) throw new ValidationError('Deleted shifts require report scope');
    const access = await requireModuleAccess(req, reportScope ? 'reports' : 'shifts');
    // scope=master lists company-wide shift definitions (no branch), used by the attendance shift manager.
    const branchId = query.data.scope === 'master' ? null : (query.data.branchId || access.branchId);
    if (!reportScope && query.data.scope !== 'master' && !branchId) throw new ValidationError('branchId is required');
    if (branchId) assertBranch(access, branchId);
    const dateFilter = query.data.from || query.data.to ? {
      shift_date: {
        ...(query.data.from ? { gte: asDate(query.data.from) } : {}),
        ...(query.data.to ? { lte: asDate(query.data.to) } : {}),
      },
    } : {};
    const shifts = await prisma.shifts.findMany({
      where: { ...(includeDeleted ? {} : { deleted_at: null }), branch_id: branchId, ...dateFilter },
      orderBy: query.data.scope === 'master' ? [{ name: 'asc' }] : [{ shift_date: 'asc' }, { start_time: 'asc' }],
      include: { branches: { select: { name: true, location: true } } },
    });
    const assignments = await prisma.shift_assignments.findMany({
      where: { ...(includeDeleted ? {} : { deleted_at: null }), shift_id: { in: shifts.map((shift) => shift.id) } },
      include: { employees: { select: { first_name: true, last_name: true, display_name: true, full_name: true, role: true, department: true, avatar_url: true, branch_id: true, branches: { select: { name: true } } } } },
    });
    res.json({ success: true, data: { shifts: shifts.map(serialize), assignments } });
  } catch (error) { next(error); }
});

router.post('/', validateBody(shiftSchema), async (req, res, next) => {
  try {
    const input = req.body as ShiftInput;
    const access = await requireModuleAccess(req, 'shifts');
    assertBranch(access, input.branch_id);
    const row = await prisma.shifts.create({ data: toData(input) });
    res.status(201).json({ success: true, data: serialize(row) });
  } catch (error) { next(error); }
});

router.post('/bulk-delete', validateBody(z.object({ ids: z.array(uuid).min(1).max(500) }).strict()), async (req, res, next) => {
  try {
    const access = await requireModuleAccess(req, 'shifts');
    const ids = [...new Set(req.body.ids as string[])];
    await loadShifts(access, ids);
    const { count } = await prisma.shifts.updateMany({ where: { id: { in: ids }, deleted_at: null }, data: { deleted_at: new Date() } });
    res.json({ success: true, data: { count } });
  } catch (error) { next(error); }
});

const copyWeekSchema = z.object({
  shifts: z.array(shiftSchema.extend({ sourceId: uuid })).min(1).max(500),
  assignments: z.array(z.object({ shift_id: uuid, employee_id: uuid }).strict()).max(5000).default([]),
}).strict();

router.post('/copy-week', validateBody(copyWeekSchema), async (req, res, next) => {
  try {
    const input = req.body as z.infer<typeof copyWeekSchema>;
    const access = await requireModuleAccess(req, 'shifts');
    // Copy from stored shifts the caller may access; the request supplies only which shifts and staff to copy.
    const sources = await loadShifts(access, input.shifts.map((shift) => shift.sourceId));
    const sourceIds = new Set(sources.map((source) => source.id));
    for (const shift of input.shifts) assertBranch(access, shift.branch_id);
    const assignments = input.assignments.filter((assignment) => sourceIds.has(assignment.shift_id));
    const employeeIds = [...new Set(assignments.map((assignment) => assignment.employee_id))];
    if (employeeIds.length) {
      const employees = await prisma.employees.findMany({ where: { id: { in: employeeIds }, deleted_at: null }, select: { id: true, branch_id: true } });
      if (employees.length !== employeeIds.length) throw new ValidationError('An assigned employee does not exist');
      for (const employee of employees) assertBranch(access, employee.branch_id);
    }
    const created = await prisma.$transaction(async (tx) => {
      const map = new Map<string, string>();
      const rows = [];
      for (const { sourceId, ...shift } of input.shifts) {
        const date = asDate(shift.shift_date);
        date.setUTCDate(date.getUTCDate() + 7);
        const row = await tx.shifts.create({ data: { ...toData(shift), shift_date: date } });
        map.set(sourceId, row.id);
        rows.push(row);
      }
      const copies = assignments.map((assignment) => ({ shift_id: map.get(assignment.shift_id)!, employee_id: assignment.employee_id, status: 'scheduled' }));
      if (copies.length) await tx.shift_assignments.createMany({ data: copies });
      return rows;
    });
    res.json({ success: true, data: created.map(serialize) });
  } catch (error) { next(error); }
});

router.delete('/assignments/:assignmentId', async (req, res, next) => {
  try {
    const id = uuid.safeParse(req.params.assignmentId);
    if (!id.success) throw new ValidationError('Invalid assignment ID');
    const access = await requireModuleAccess(req, 'shifts');
    const assignment = await prisma.shift_assignments.findFirst({ where: { id: id.data, deleted_at: null }, select: { id: true, shifts: { select: { branch_id: true } } } });
    if (!assignment) throw new NotFoundError('Shift assignment not found');
    assertBranch(access, assignment.shifts.branch_id);
    await prisma.shift_assignments.update({ where: { id: assignment.id }, data: { deleted_at: new Date() } });
    res.json({ success: true, data: { id: assignment.id } });
  } catch (error) { next(error); }
});

router.patch('/:shiftId', validateBody(shiftSchema), async (req, res, next) => {
  try {
    const id = uuid.safeParse(req.params.shiftId);
    if (!id.success) throw new ValidationError('Invalid shift ID');
    const input = req.body as ShiftInput;
    const access = await requireModuleAccess(req, 'shifts');
    await loadShifts(access, [id.data]);
    assertBranch(access, input.branch_id);
    const row = await prisma.shifts.update({ where: { id: id.data }, data: toData(input) });
    res.json({ success: true, data: serialize(row) });
  } catch (error) { next(error); }
});

router.delete('/:shiftId', async (req, res, next) => {
  try {
    const id = uuid.safeParse(req.params.shiftId);
    if (!id.success) throw new ValidationError('Invalid shift ID');
    const access = await requireModuleAccess(req, 'shifts');
    await loadShifts(access, [id.data]);
    await prisma.shifts.update({ where: { id: id.data }, data: { deleted_at: new Date() } });
    res.json({ success: true, data: { id: id.data } });
  } catch (error) { next(error); }
});

router.post('/:shiftId/assignments', validateBody(z.object({ employeeIds: z.array(uuid).min(1).max(500) }).strict()), async (req, res, next) => {
  try {
    const id = uuid.safeParse(req.params.shiftId);
    if (!id.success) throw new ValidationError('Invalid shift ID');
    const access = await requireModuleAccess(req, 'shifts');
    const [shift] = await loadShifts(access, [id.data]);
    const requested = [...new Set(req.body.employeeIds as string[])];
    const employees = await prisma.employees.findMany({ where: { id: { in: requested }, deleted_at: null }, select: { id: true, branch_id: true } });
    if (employees.length !== requested.length) throw new ValidationError('An assigned employee does not exist');
    for (const employee of employees) assertBranch(access, employee.branch_id);
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.shift_assignments.findMany({ where: { shift_id: shift.id, deleted_at: null }, select: { employee_id: true } });
      const already = new Set(existing.map((row) => row.employee_id));
      const ids = requested.filter((employeeId) => !already.has(employeeId)).slice(0, Math.max(0, (shift.capacity || 1) - existing.length));
      if (!ids.length) return { count: 0 };
      return tx.shift_assignments.createMany({ data: ids.map((employee_id) => ({ shift_id: shift.id, employee_id, status: 'scheduled' })) });
    });
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
});

export const shiftRoutes = router;
