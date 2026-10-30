import { Router } from 'express';
import { attendanceController } from '../controllers/attendance.controller.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { CheckInSchema, AttendanceRecordCreateSchema, AttendanceRecordUpdateSchema } from '../validators/attendance.validator.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { prisma } from '../config/database.js';
import { z } from 'zod';
import { ForbiddenError, ValidationError } from '../utils/http-error.js';
import { attendanceRecordAccess, authorizeAttendanceEmployee, getAttendanceScope } from '../middleware/guards/attendance-access.middleware.js';

const router = Router();

router.use(authenticate);

router.post('/check-in', validateBody(CheckInSchema), attendanceController.checkIn);
router.post('/check-out', validateBody(CheckInSchema), attendanceController.checkOut);
router.post('/records', validateBody(AttendanceRecordCreateSchema), attendanceRecordAccess('body'), attendanceController.createRecord);
router.patch('/records/:id', validateBody(AttendanceRecordUpdateSchema), attendanceRecordAccess('record'), attendanceController.updateRecord);
router.delete('/records/:id', attendanceRecordAccess('record'), attendanceController.deleteRecord);

router.get('/overtime', async (req, res, next) => {
  try {
    const parsed = z.object({ branchId: z.string().uuid().optional(), employeeId: z.string().uuid().optional() }).strict().safeParse(req.query);
    if (!parsed.success) throw new ValidationError('Invalid overtime filters');
    const input = parsed.data;
    const scope = await getAttendanceScope(req);
    if (input.branchId && !scope.global && input.branchId !== scope.branchId) throw new ForbiddenError('Overtime access to another branch is not permitted');
    if (input.employeeId) await authorizeAttendanceEmployee(req, input.employeeId, false);
    const employeeScope = scope.global ? {} : scope.branchView && scope.branchId
      ? { branch_id: scope.branchId }
      : scope.employeeId ? { OR: [{ id: scope.employeeId }, { reports_to: scope.employeeId }, { line_manager: scope.employeeId }] }
      : { id: '00000000-0000-0000-0000-000000000000' };
    const rows = await prisma.overtime_records.findMany({
      where: { deleted_at: null, ...(input.employeeId ? { employee_id: input.employeeId } : {}),
        ...(scope.global && input.branchId ? { branch_id: input.branchId } : {}),
        employees_overtime_records_employee_idToemployees: employeeScope },
      orderBy: [{ from_date: 'desc' }, { created_at: 'desc' }], take: 500,
      include: { employees_overtime_records_employee_idToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, full_name: true, department: true, role: true, avatar_url: true, branch_id: true, branches: { select: { id: true, name: true } } } } },
    });
    return res.json({ success: true, data: rows.map(({ employees_overtime_records_employee_idToemployees: employee, ...record }) => ({
      ...record, employees: employee, overtime_hours: Number(record.overtime_hours),
      from_date: record.from_date.toISOString().slice(0, 10), to_date: record.to_date.toISOString().slice(0, 10),
      time_in: record.time_in.toISOString().slice(11, 19), time_out: record.time_out.toISOString().slice(11, 19),
    })) });
  } catch (error) { next(error); }
});

const timeLogSchema = z.object({
  employeeId: z.string().uuid(), date: z.iso.date(),
  logType: z.enum(['in', 'out']), time24h: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/),
  branchId: z.string().uuid().nullable().optional(), workLocationId: z.string().uuid().nullable().optional(),
  status: z.enum(['ontime', 'late']).optional(), lateMinutes: z.number().int().min(0).optional(),
  notes: z.string().max(2000).nullable().optional(),
});

router.post('/time-log', validateBody(timeLogSchema), async (req, res, next) => {
  try {
    const input = req.body as z.infer<typeof timeLogSchema>;
    await authorizeAttendanceEmployee(req, input.employeeId, true);
    const target = await prisma.employees.findFirst({ where: { id: input.employeeId, deleted_at: null }, select: { branch_id: true } });
    if (input.branchId && input.branchId !== target?.branch_id) return res.status(400).json({ error: { code: 'INVALID_BRANCH', message: 'Branch must match the employee' } });
    if (input.workLocationId) {
      const location = await prisma.work_locations.findFirst({ where: { id: input.workLocationId, deleted_at: null }, select: { branch_id: true } });
      if (!location || location.branch_id !== target?.branch_id) return res.status(400).json({ error: { code: 'INVALID_LOCATION', message: 'Work location must match the employee branch' } });
    }
    const date = new Date(`${input.date}T00:00:00.000Z`);
    const time = new Date(`1970-01-01T${input.time24h.length === 5 ? `${input.time24h}:00` : input.time24h}Z`);
    const existing = await prisma.attendance_records.findFirst({ where: { employee_id: input.employeeId, date, deleted_at: null } });
    const data: any = input.logType === 'in'
      ? { clock_in: time, clock_in_branch_id: input.branchId ?? null, work_location_id: input.workLocationId ?? null, status: input.status ?? 'ontime', late_minutes: input.lateMinutes ?? 0, notes: input.notes ?? null }
      : { clock_out: time, clock_out_branch_id: input.branchId ?? null, work_location_id: input.workLocationId ?? null, notes: input.notes ?? null };
    const record = existing
      ? await prisma.attendance_records.update({ where: { id: existing.id }, data })
      : await prisma.attendance_records.create({ data: { employee_id: input.employeeId, date, ...data } });
    return res.json({ success: true, data: record });
  } catch (err) { next(err); }
});

router.get('/time-log', async (req, res, next) => {
  try {
    const employeeId = String(req.query.employeeId || '');
    const date = String(req.query.date || '');
    if (!z.string().uuid().safeParse(employeeId).success || !z.iso.date().safeParse(date).success) return res.status(400).json({ error: { code: 'INVALID_QUERY', message: 'Valid employeeId and date are required' } });
    await authorizeAttendanceEmployee(req, employeeId, false);
    const record = await prisma.attendance_records.findFirst({ where: { employee_id: employeeId, date: new Date(`${date}T00:00:00.000Z`), deleted_at: null } });
    return res.json({ success: true, data: record });
  } catch (err) { next(err); }
});

export const attendanceRoutes = router;
