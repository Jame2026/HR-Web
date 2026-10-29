import { Router } from 'express';
import { attendanceController } from '../controllers/attendance.controller.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { CheckInSchema } from '../validators/attendance.validator.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { prisma } from '../config/database.js';
import { z } from 'zod';

const router = Router();

router.use(authenticate);

router.post('/check-in', validateBody(CheckInSchema), attendanceController.checkIn);
router.post('/check-out', validateBody(CheckInSchema), attendanceController.checkOut);

const timeLogSchema = z.object({
  employeeId: z.string().uuid(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  logType: z.enum(['in', 'out']), time24h: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  branchId: z.string().uuid().nullable().optional(), workLocationId: z.string().uuid().nullable().optional(),
  status: z.enum(['ontime', 'late']).optional(), lateMinutes: z.number().int().min(0).optional(),
  notes: z.string().max(2000).nullable().optional(),
});

router.post('/time-log', async (req, res, next) => {
  try {
    const input = timeLogSchema.parse(req.body);
    const date = new Date(`${input.date}T00:00:00.000Z`);
    const time = new Date(`1970-01-01T${input.time24h}`);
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
    if (!employeeId || !date) return res.status(400).json({ error: { code: 'INVALID_QUERY', message: 'employeeId and date are required' } });
    const record = await prisma.attendance_records.findFirst({ where: { employee_id: employeeId, date: new Date(`${date}T00:00:00.000Z`), deleted_at: null } });
    return res.json({ success: true, data: record });
  } catch (err) { next(err); }
});

export const attendanceRoutes = router;
