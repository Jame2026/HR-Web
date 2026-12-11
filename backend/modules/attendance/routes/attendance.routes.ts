import { Router, type Request } from 'express';
import { overtimeRoutes } from './overtime.routes.js';
import { attendanceController } from '../controllers/attendance.controller.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { CheckInSchema, CheckOutSchema, OutsideCheckOutSchema, AttendanceRecordCreateSchema, AttendanceRecordUpdateSchema } from '../validators/attendance.validator.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { attendanceOperationsService } from '../services/attendance-operations.service.js';
import { z } from 'zod';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { attendanceRecordAccess } from '../../../middleware/guards/attendance-access.middleware.js';
import { scheduleTemplateRoutes } from './schedule-templates.routes.js';
import { requireRoles } from '../../../middleware/guards/rbac.middleware.js';
import * as selfAttendance from '../services/self-attendance.service.js';
import { terminalRoutes } from './terminal.routes.js';
import { timeRequestRoutes } from './time-requests.routes.js';
import { timeLogRoutes } from './time-log.routes.js';
import { employeeRecordsRoutes } from './employee-records.routes.js';
import { attendanceLeaveRoutes } from './attendance-leave.routes.js';
import { cacheService } from '../../../services/cache.service.js';
import { attendanceNotificationController } from '../controllers/attendance-notification.controller.js';
import { telegramReminderController } from '../controllers/telegram-reminder.controller.js';
import { autoCheckoutService } from '../services/auto-checkout.service.js';

const router = Router();

router.use(authenticate);
router.use(scheduleTemplateRoutes);
router.use('/terminal', terminalRoutes);
router.use('/time-requests', timeRequestRoutes);

function selfEmployeeId(req: Request) {
  if (!req.user?.employeeId) throw new ForbiddenError('No employee record is linked to this account');
  return req.user.employeeId;
}
/** The acting account, so the reason rule can read the role that owns it. */
function reasonActor(req: Request) {
  return { userId: req.user?.id ?? null, email: req.user?.email ?? null };
}
function clockedIn() {
  cacheService.invalidatePrefix('attendance:');
  cacheService.invalidatePrefix('http:');
}
const PositionSchema = z.object({
  latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180),
  accuracy: z.number().nonnegative(), timestamp: z.number(),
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
    const result = await selfAttendance.checkIn(selfEmployeeId(req), req.body, undefined, reasonActor(req));
    clockedIn();
    res.status(201).json({ success: true, data: result });
  } catch (error) { next(error); }
});
router.post('/check-out', validateBody(CheckOutSchema), async (req, res, next) => {
  try {
    const result = await selfAttendance.checkOut(selfEmployeeId(req), req.body, undefined, reasonActor(req));
    clockedIn();
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
});
router.get('/outside-check-out/context', async (req, res, next) => {
  try { res.json({ success: true, data: await selfAttendance.outsideCheckoutContext(selfEmployeeId(req), reasonActor(req)) }); }
  catch (error) { next(error); }
});
/** Today's shift and whether a reason is already required, so the UI can ask before submitting. */
router.get('/my-shift-today', async (req, res, next) => {
  try { res.json({ success: true, data: await selfAttendance.myShiftToday(selfEmployeeId(req), undefined, reasonActor(req)) }); }
  catch (error) { next(error); }
});
router.post('/outside-check-out', validateBody(OutsideCheckOutSchema), async (req, res, next) => {
  try {
    const result = await selfAttendance.outsideCheckOut(selfEmployeeId(req), req.body, undefined, reasonActor(req));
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
      attendanceOperationsService.findMany('working_outside', { where: { employee_id: employeeId, deleted_at: null }, select: { id: true, work_date: true, work_status: true, work_checked_in_at: true, created_at: true }, orderBy: { created_at: 'desc' }, take: 50 }),
      attendanceOperationsService.findMany('shift_assignments', { where: { employee_id: employeeId, deleted_at: null }, include: { shifts: { select: { id: true, start_time: true, end_time: true, shift_date: true, deleted_at: true } } } }),
      attendanceOperationsService.findFirst('attendance_records', { where: { employee_id: employeeId, date: { gte: start, lt: end } }, select: { id: true, clock_in: true, clock_out: true, notes: true } }),
    ]);
    // Keep the legacy `outsideTasks`/`due_date` shape the web geofence hook reads.
    const outsideRows = outsideTasks.map(({ work_date, ...row }: any) => ({ ...row, due_date: work_date }));
    res.json({ success: true, data: { outsideTasks: outsideRows, shiftAssignments: shiftAssignments.map((assignment: any) => { const { shifts, ...row } = assignment; return { ...row, shift: shifts }; }), todayRecord } });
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

router.post('/rebuild-biometric', requireRoles('SUPER_ADMIN', 'ADMIN', 'HR ADMIN'), attendanceController.rebuildFromBiometricLogs);

router.use(employeeRecordsRoutes);
router.use(timeLogRoutes);
router.use(attendanceLeaveRoutes);

router.use(overtimeRoutes);

export const attendanceRoutes = router;
