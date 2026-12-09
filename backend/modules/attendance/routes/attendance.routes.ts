import { Router, type Request } from 'express';
import { overtimeRoutes } from './overtime.routes.js';
import { attendanceController } from '../controllers/attendance.controller.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { CheckInSchema, CheckOutSchema, OutsideCheckOutSchema, AttendanceRecordCreateSchema, AttendanceRecordUpdateSchema } from '../validators/attendance.validator.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { attendanceOperationsService } from '../services/attendance-operations.service.js';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { z } from 'zod';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { attendanceRecordAccess, authorizeAttendanceEmployee } from '../../../middleware/guards/attendance-access.middleware.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { scheduleTemplateRoutes } from './schedule-templates.routes.js';
import { requireRoles } from '../../../middleware/guards/rbac.middleware.js';
import * as selfAttendance from '../services/self-attendance.service.js';
import { terminalRoutes } from './terminal.routes.js';
import { timeRequestRoutes } from './time-requests.routes.js';
import { cacheService } from '../../../services/cache.service.js';
import { attendanceNotificationController } from '../controllers/attendance-notification.controller.js';
import { telegramReminderController } from '../controllers/telegram-reminder.controller.js';
import { autoCheckoutService } from '../services/auto-checkout.service.js';

const router = Router();

router.use(authenticate);
router.use(scheduleTemplateRoutes);
router.use('/terminal', terminalRoutes);
router.use('/time-requests', timeRequestRoutes);

// Web/mobile clock-in for the signed-in employee: the server's clock and the web schedule rule decide
// time, status, late and early-leave minutes (services/self-attendance.service.ts).
function selfEmployeeId(req: Request) {
  if (!req.user?.employeeId) throw new ForbiddenError('No employee record is linked to this account');
  return req.user.employeeId;
}
function clockedIn() {
  cacheService.invalidatePrefix('attendance:');
  cacheService.invalidatePrefix('http:');
}
const PositionSchema = z.object({
  latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180),
  accuracy: z.number().nonnegative(), timestamp: z.number().finite(),
}).strict();
router.post('/geofence/ping', validateBody(PositionSchema), async (req, res, next) => {
  try {
    const result = await autoCheckoutService.observe(selfEmployeeId(req), req.user!.id, req.body);
    if (result.checkedOutCount) clockedIn();
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
});
router.post('/check-in', validateBody(CheckInSchema), async (req, res, next) => {
  try {
    const result = await selfAttendance.checkIn(selfEmployeeId(req), req.body);
    clockedIn();
    res.status(201).json({ success: true, data: result });
  } catch (error) { next(error); }
});
router.post('/check-out', validateBody(CheckOutSchema), async (req, res, next) => {
  try {
    const result = await selfAttendance.checkOut(selfEmployeeId(req), req.body);
    clockedIn();
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
});
router.get('/outside-check-out/context', async (req, res, next) => {
  try { res.json({ success: true, data: await selfAttendance.outsideCheckoutContext(selfEmployeeId(req)) }); }
  catch (error) { next(error); }
});
/** Today's shift and whether a reason is already required, so the UI can ask before submitting. */
router.get('/my-shift-today', async (req, res, next) => {
  try { res.json({ success: true, data: await selfAttendance.myShiftToday(selfEmployeeId(req)) }); }
  catch (error) { next(error); }
});
router.post('/outside-check-out', validateBody(OutsideCheckOutSchema), async (req, res, next) => {
  try {
    const result = await selfAttendance.outsideCheckOut(selfEmployeeId(req), req.body);
    clockedIn();
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
});
router.post('/notifications/event', attendanceNotificationController.notify);
router.get('/telegram-reminders', telegramReminderController.overview);
router.post('/telegram-reminders/send', telegramReminderController.send);
/** The caller's site or branch (geofence, hours, grace) and default work location, for the check-in screen. */
router.get('/my-site', async (req, res, next) => {
  try {
    const { ctx, defaultWorkLocationId } = await selfAttendance.loadDay(selfEmployeeId(req));
    res.json({ success: true, data: { site: ctx.site, defaultWorkLocationId } });
  } catch (error) { next(error); }
});
router.get('/geofence-state', async (req, res, next) => {
  try {
    const employeeId = selfEmployeeId(req);
    const day = z.iso.date().safeParse(req.query.date);
    if (!day.success) throw new ValidationError('A valid date is required');
    const start = new Date(`${day.data}T00:00:00.000Z`);
    const end = new Date(start); end.setUTCDate(end.getUTCDate() + 1);
    const [outsideTasks, shiftAssignments, todayRecord] = await Promise.all([
      attendanceOperationsService.findMany('tasks', { where: { assigned_to: employeeId, is_outside_work: true, deleted_at: null }, select: { id: true, due_date: true, work_status: true, work_checked_in_at: true, created_at: true } }),
      attendanceOperationsService.findMany('shift_assignments', { where: { employee_id: employeeId, deleted_at: null }, include: { shifts: { select: { id: true, start_time: true, end_time: true, shift_date: true, deleted_at: true } } } }),
      attendanceOperationsService.findFirst('attendance_records', { where: { employee_id: employeeId, date: { gte: start, lt: end } }, select: { id: true, clock_in: true, clock_out: true, notes: true } }),
    ]);
    res.json({ success: true, data: { outsideTasks, shiftAssignments: shiftAssignments.map((assignment: any) => { const { shifts, ...row } = assignment; return { ...row, shift: shifts }; }), todayRecord } });
  } catch (error) { next(error); }
});
router.post('/records', validateBody(AttendanceRecordCreateSchema), attendanceRecordAccess('body'), attendanceController.createRecord);
router.post('/records/:id/auto-checkout', validateBody(PositionSchema), async (req, res, next) => {
  try {
    const result = await autoCheckoutService.run(new Date(), {
      ...req.body, employeeId: selfEmployeeId(req), recordId: req.params.id as string,
    }, req.user!.id);
    if (result.checkedOutCount) clockedIn();
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
});

// Manual / on-demand trigger for background auto-checkout service
router.post('/auto-checkout/trigger', requireRoles('SUPER_ADMIN', 'ADMIN', 'HR ADMIN'), async (req, res, next) => {
  try {
    const result = await autoCheckoutService.run();
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
});
router.put('/records/:id', validateBody(AttendanceRecordUpdateSchema), attendanceRecordAccess('record'), attendanceController.updateRecord);
router.delete('/records/:id', attendanceRecordAccess('record'), attendanceController.deleteRecord);

// Restricted because this deliberately replaces the selected employee's
// machine-derived punches for the chosen month.
router.post('/rebuild-biometric', requireRoles('SUPER_ADMIN', 'ADMIN', 'HR ADMIN'), attendanceController.rebuildFromBiometricLogs);

// GET /attendance/employees-with-records
// Returns employees (filtered by branch/scope) + their attendance records.
// Used by the attendance page instead of direct Supabase queries.
router.get('/employees-with-records', async (req, res, next) => {
  try {
    const query = z.object({
      branchId: z.uuid().optional(),
      startDate: z.iso.date().optional(),
      endDate: z.iso.date().optional(),
      limit: z.coerce.number().int().min(1).max(10000).optional(),
    }).safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid query parameters');

    const access = await getModuleAccess(req, 'attendance');

    // Build employee filter
    const empWhere: any = { deleted_at: null };
    if (access.global) {
      if (query.data.branchId) empWhere.branch_id = query.data.branchId;
    } else if (access.branchId) {
      empWhere.branch_id = access.branchId;
    } else if (access.employeeId) {
      empWhere.id = access.employeeId;
    } else {
      return res.json({ success: true, data: { employees: [], records: [] } });
    }

    const empSelect = {
      id: true, first_name: true, last_name: true, display_name: true, full_name: true,
      department: true, division: true, line_manager: true, reports_to: true,
      role: true, position: true, avatar_url: true, branch_id: true, status: true,
      default_work_location_id: true, employee_code: true, biometric_user_id: true,
      basic_salary: true, contract_rate: true, contract_rate_currency: true,
      contract_rate_frequency: true, tax_method: true, contract_type: true,
      employment_type: true, site: true, join_date: true, bu_full_name: true,
      head_of_department: true,
      branches: { select: { id: true, name: true } },
      work_locations: { select: { id: true, name: true } },
    } as const;

    // Fetch employees and exited employee IDs in parallel
    const [employees, exitRows] = await Promise.all([
      attendanceOperationsService.findMany('employees', { where: empWhere, select: empSelect, orderBy: { first_name: 'asc' } }),
      attendanceOperationsService.findMany('employee_exits', { select: { employee_id: true, status: true } }),
    ]);

    const exitedIds = new Set(
      exitRows.filter((e: any) => (e.status || '').toLowerCase().trim() !== 'cancelled').map((e: any) => e.employee_id).filter(Boolean)
    );

    const EXIT_STATUSES = new Set(['inactive', 'exited', 'terminated', 'resigned', 'suspended', 'deactivate', 'deactivated']);
    const activeEmployees = employees.filter((e: any) => {
      const st = (e.status || '').toLowerCase().trim();
      if (EXIT_STATUSES.has(st) || ['exit', 'black', 'terminat', 'resign', 'suspend', 'inact'].some((k) => st.includes(k))) return false;
      return !exitedIds.has(e.id);
    });

    // Attendance is historical data.  A person may have left or been made
    // inactive after checking in, but their previous check-in/out records
    // must remain visible to users who have access to this branch.
    const recordEmployeeIds = employees.map((e: any) => e.id);

    // Build record date filter
    const recWhere: any = { deleted_at: null, employee_id: { in: recordEmployeeIds } };
    if (query.data.startDate || query.data.endDate) {
      recWhere.date = {
        ...(query.data.startDate ? { gte: new Date(`${query.data.startDate}T00:00:00.000Z`) } : {}),
        ...(query.data.endDate ? { lte: new Date(`${query.data.endDate}T23:59:59.000Z`) } : {}),
      };
    }

    const records = recordEmployeeIds.length > 0 ? await attendanceOperationsService.findMany('attendance_records', {
      where: recWhere,
      select: {
        id: true, employee_id: true, date: true, clock_in: true, clock_out: true,
        break_out: true, break_in: true, early_leave_minutes: true,
        clock_in_latitude: true, clock_in_longitude: true,
        clock_out_latitude: true, clock_out_longitude: true,
        clock_in_branch_id: true, clock_out_branch_id: true, work_location_id: true,
        status: true, late_minutes: true, hours_worked: true, notes: true,
        // late_reason, is_late, is_early_checkout and early_minutes may be absent until
        // the migration runs, so they are read separately below.
        early_checkout_reason: true,
        deleted_at: true,
        work_locations: { select: { id: true, name: true } },
      },
      orderBy: { date: 'desc' },
      take: query.data.limit ?? 5000,
    }) : [];

    // `late_reason` lives behind a raw query: it is not in the generated client yet.
    if (records.length > 0) {
      const ids = records.map((row: any) => row.id);
      try {
        const reasons = await prisma.$queryRaw<Array<{ id: string; late_reason: string | null; is_late: boolean | null; is_early_checkout: boolean | null; early_minutes: number | null }>>`
          SELECT id, late_reason, is_late, is_early_checkout, early_minutes
          FROM public.attendance_records
          WHERE id = ANY(ARRAY[${Prisma.join(ids.map((id: string) => Prisma.sql`${id}::uuid`))}]::uuid[])
        `;
        const byId = new Map(reasons.map((row) => [row.id, row]));
        for (const row of records as any[]) {
          const extra = byId.get(row.id);
          if (!extra) continue;
          row.late_reason = extra.late_reason;
          row.is_late = extra.is_late;
          row.is_early_checkout = extra.is_early_checkout;
          row.early_minutes = extra.early_minutes;
        }
      } catch {
        // Migration not applied yet: keep the derived flags above.
      }
    }

    const fmt = (d: Date | null) => d?.toISOString() ?? null;
    const fmtDate = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;
    const fmtTime = (d: Date | null) => d?.toISOString().slice(11, 19) ?? null;
    const fmtDate2 = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

    return res.json({
      success: true,
      data: {
        employees: activeEmployees.map((e: any) => ({
          ...e,
          join_date: fmtDate2((e as any).join_date),
        })),
        // Keep the active list above for schedules/forms, while supplying a
        // complete employee map for historical attendance records.
        recordEmployees: employees.map((e: any) => ({
          ...e,
          join_date: fmtDate2((e as any).join_date),
        })),
        records: records.map((r: any) => ({
          ...r,
          date: fmtDate(r.date),
          clock_in: fmtTime(r.clock_in),
          clock_out: fmtTime(r.clock_out),
          break_out: fmtTime(r.break_out),
          break_in: fmtTime(r.break_in),
          early_leave_minutes: r.early_leave_minutes != null ? Number(r.early_leave_minutes) : 0,
          hours_worked: r.hours_worked != null ? Number(r.hours_worked) : null,
          deleted_at: fmt(r.deleted_at),
          work_location: r.work_locations ?? null,
          is_late: r.is_late ?? (r.status === 'late' || (r.late_minutes ?? 0) > 0),
          is_early_checkout: r.is_early_checkout ?? ((r.early_leave_minutes ?? 0) > 0 || r.early_checkout_reason != null),
          early_minutes: r.early_minutes ?? r.early_leave_minutes ?? 0,
          late_reason: r.late_reason ?? null,
        })),
      },
    });
  } catch (error) { next(error); }
});

router.use(overtimeRoutes);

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

export const attendanceRoutes = router;
