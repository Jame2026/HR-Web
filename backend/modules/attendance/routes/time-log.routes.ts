import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { authorizeAttendanceEmployee } from '../../../middleware/guards/attendance-access.middleware.js';
import { attendanceOperationsService } from '../services/attendance-operations.service.js';
import { stampChanges } from '../services/record-source.js';

const router = Router();

const timeLogSchema = z.object({
  employeeId: z.uuid(), date: z.iso.date(),
  logType: z.enum(['in', 'out']), time24h: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/),
  branchId: z.uuid().nullable().optional(), workLocationId: z.uuid().nullable().optional(),
  status: z.enum(['ontime', 'late']).optional(), lateMinutes: z.number().int().min(0).optional(),
  notes: z.string().max(2000).nullable().optional(),
});

router.post('/time-log', validateBody(timeLogSchema), async (req, res, next) => {
  try {
    const input = req.body as z.infer<typeof timeLogSchema>;
    await authorizeAttendanceEmployee(req, input.employeeId, true);
    const target = await attendanceOperationsService.findFirst('employees', { where: { id: input.employeeId, deleted_at: null }, select: { branch_id: true } });
    if (input.branchId && input.branchId !== target?.branch_id) return res.status(400).json({ error: { code: 'INVALID_BRANCH', message: 'Branch must match the employee' } });
    if (input.workLocationId) {
      const location = await attendanceOperationsService.findFirst('work_locations', { where: { id: input.workLocationId, deleted_at: null }, select: { branch_id: true } });
      if (!location || location.branch_id !== target?.branch_id) return res.status(400).json({ error: { code: 'INVALID_LOCATION', message: 'Work location must match the employee branch' } });
    }
    const date = new Date(`${input.date}T00:00:00.000Z`);
    const timeValue = input.time24h.length === 5 ? `${input.time24h}:00` : input.time24h;
    const time = new Date(`1970-01-01T${timeValue}Z`);
    const existing = await attendanceOperationsService.findFirst('attendance_records', { where: { employee_id: input.employeeId, date, deleted_at: null } });
    const data: any = input.logType === 'in'
      ? { clock_in: time, clock_in_branch_id: input.branchId ?? null, work_location_id: input.workLocationId ?? null, status: input.status ?? 'ontime', late_minutes: input.lateMinutes ?? 0, notes: input.notes ?? null }
      : { clock_out: time, clock_out_branch_id: input.branchId ?? null, work_location_id: input.workLocationId ?? null, notes: input.notes ?? null };
    Object.assign(data, stampChanges(existing as { clock_in: Date | null; clock_out: Date | null } | null, data, 'manual', req.user?.email ?? null));
    const record = existing
      ? await attendanceOperationsService.update('attendance_records', { where: { id: existing.id }, data })
      : await attendanceOperationsService.create('attendance_records', { data: { employee_id: input.employeeId, date, ...data } });
    return res.json({ success: true, data: record });
  } catch (err) { next(err); }
});

router.get('/time-log', async (req, res, next) => {
  try {
    const query = z.object({ employeeId: z.uuid(), date: z.iso.date() }).safeParse(req.query);
    if (!query.success) return res.status(400).json({ error: { code: 'INVALID_QUERY', message: 'Valid employeeId and date are required' } });
    const { employeeId, date } = query.data;
    await authorizeAttendanceEmployee(req, employeeId, false);
    const record = await attendanceOperationsService.findFirst('attendance_records', { where: { employee_id: employeeId, date: new Date(`${date}T00:00:00.000Z`), deleted_at: null } });
    return res.json({ success: true, data: record });
  } catch (err) { next(err); }
});

export const timeLogRoutes = router;
