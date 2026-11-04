import { routeParam } from '../utils/route-param.js';
import { Router, type Request } from 'express';
import { attendanceController } from '../controllers/attendance.controller.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { CheckInSchema, AttendanceRecordCreateSchema, AttendanceRecordUpdateSchema } from '../validators/attendance.validator.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { attendanceOperationsService } from '../services/attendance-operations.service.js';
import { z } from 'zod';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { attendanceRecordAccess, authorizeAttendanceEmployee, getAttendanceScope } from '../middleware/guards/attendance-access.middleware.js';
import { assertRecordAccess, getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { calcOvertimeHours } from '../services/overtime-hours.js';
import { scheduleTemplateRoutes } from './schedule-templates.routes.js';
import { requireRoles } from '../middleware/guards/rbac.middleware.js';
import * as selfAttendance from '../services/self-attendance.service.js';
import { terminalRoutes } from './terminal.routes.js';
import { timeRequestRoutes } from './time-requests.routes.js';
import { cacheService } from '../services/cache.service.js';
<<<<<<< HEAD
import { attendanceNotificationController } from '../controllers/attendance-notification.controller.js';
=======
import { canAccessRecord } from '../services/module-access-policy.js';
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0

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
router.post('/check-in', validateBody(CheckInSchema), async (req, res, next) => {
  try {
    const result = await selfAttendance.checkIn(selfEmployeeId(req), req.body);
    clockedIn();
    res.status(201).json({ success: true, data: result });
  } catch (error) { next(error); }
});
router.post('/check-out', validateBody(CheckInSchema), async (req, res, next) => {
  try {
    const result = await selfAttendance.checkOut(selfEmployeeId(req), req.body);
    clockedIn();
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
});
router.post('/notifications/event', attendanceNotificationController.notify);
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
router.patch('/records/:id/auto-checkout', validateBody(z.object({ clock_out: z.string().regex(/^\d{2}:\d{2}:\d{2}$/), hours_worked: z.number().min(0).max(24), notes: z.string().max(2000).nullable() }).strict()), attendanceRecordAccess('record'), async (req, res, next) => {
  try {
    const row = await attendanceOperationsService.update('attendance_records', { where: { id: req.params.id }, data: req.body });
    clockedIn();
    res.json({ success: true, data: row });
  } catch (error) { next(error); }
});
router.patch('/records/:id', validateBody(AttendanceRecordUpdateSchema), attendanceRecordAccess('record'), attendanceController.updateRecord);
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
      branchId: z.string().uuid().optional(),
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
        clock_in_branch_id: true, clock_out_branch_id: true, work_location_id: true,
        status: true, late_minutes: true, hours_worked: true, notes: true,
        deleted_at: true,
        work_locations: { select: { id: true, name: true } },
      },
      orderBy: { date: 'desc' },
      take: query.data.limit ?? 5000,
    }) : [];

    const fmt = (d: Date | null) => d?.toISOString() ?? null;
    const fmtDate = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;
    const fmtTime = (d: Date | null) => d?.toISOString().slice(11, 19) ?? null;
    const fmtDate2 = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

    // Pay fields need payroll access to that employee's branch, or the employee's own record.
    const payAccess = await getModuleAccess(req, 'payroll');
    const withPayScope = (e: typeof activeEmployees[number]) => {
      if (canAccessRecord(payAccess, { employeeId: e.id, branchId: e.branch_id })) return e;
      const { basic_salary, contract_rate, contract_rate_currency, contract_rate_frequency, tax_method, ...rest } = e;
      return rest;
    };

    return res.json({
      success: true,
      data: {
<<<<<<< HEAD
        employees: activeEmployees.map((e: any) => ({
          ...e,
=======
        employees: activeEmployees.map((e) => ({
          ...withPayScope(e),
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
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
          hours_worked: r.hours_worked != null ? Number(r.hours_worked) : null,
          deleted_at: fmt(r.deleted_at),
          work_location: r.work_locations ?? null,
        })),
      },
    });
  } catch (error) { next(error); }
});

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
    const rows = await attendanceOperationsService.findMany('overtime_records', {
      where: { deleted_at: null, ...(input.employeeId ? { employee_id: input.employeeId } : {}),
        ...(scope.global && input.branchId ? { branch_id: input.branchId } : {}),
        employees_overtime_records_employee_idToemployees: employeeScope },
      orderBy: [{ from_date: 'desc' }, { created_at: 'desc' }], take: 500,
      include: { employees_overtime_records_employee_idToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, full_name: true, department: true, role: true, avatar_url: true, branch_id: true, branches: { select: { id: true, name: true } } } } },
    });
    return res.json({ success: true, data: rows.map((row: any) => { const { employees_overtime_records_employee_idToemployees: employee, ...record } = row; return ({
      ...record, employees: employee, overtime_hours: Number(record.overtime_hours),
      from_date: record.from_date.toISOString().slice(0, 10), to_date: record.to_date.toISOString().slice(0, 10),
      time_in: record.time_in.toISOString().slice(11, 19), time_out: record.time_out.toISOString().slice(11, 19),
    }); }) });
  } catch (error) { next(error); }
});

const clockTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/);
const overtimeCreateSchema = z.object({
  employee_id: z.string().uuid(),
  overtime_type: z.string().trim().min(1).max(100),
  from_date: z.iso.date(), to_date: z.iso.date(),
  time_in: clockTime, time_out: clockTime,
  break_minutes: z.number().int().min(0).max(1440).default(0),
  reason: z.string().trim().min(1).max(2000),
  remark: z.string().trim().max(2000).nullable().optional(),
  attachment_url: z.string().max(2048).regex(/^(https?:\/\/|\/(?!\/))/, 'Attachment must be an http(s) URL or a site path').nullable().optional(),
  attachment_name: z.string().max(255).nullable().optional(),
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
  approver_employee_id: z.string().uuid().nullable().optional(),
  approval_date: z.iso.date().nullable().optional(),
  rejection_reason: z.string().trim().max(2000).nullable().optional(),
}).strict().refine((value) => value.from_date <= value.to_date, { message: 'from_date must not be after to_date', path: ['to_date'] });
const overtimeStatusSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  rejection_reason: z.string().trim().max(2000).nullable().optional(),
}).strict();

async function auditOvertime(req: Request, action: string, recordId: string, branchId: string | null, details: string) {
  const user = (req as any).user;
  await attendanceOperationsService.auditOvertime({
        module: 'attendance', action: `overtime_${action}`, entity_type: 'overtime_records', entity_id: recordId, branch_id: branchId,
        actor_name: user?.email, description: details, metadata: { summary: details }, created_at: new Date(),
      });
}

async function loadOvertime(id: string) {
  const record = await attendanceOperationsService.findFirst('overtime_records', {
    where: { id, deleted_at: null },
    include: { employees_overtime_records_employee_idToemployees: { select: { branch_id: true } } },
  });
  if (!record) throw new NotFoundError('Overtime request not found');
  return { ...record, branchId: record.employees_overtime_records_employee_idToemployees?.branch_id ?? null };
}

router.post('/overtime', validateBody(overtimeCreateSchema), async (req, res, next) => {
  try {
    const input = req.body as z.infer<typeof overtimeCreateSchema>;
    const access = await getModuleAccess(req, 'attendance');
    const isOwn = input.employee_id === access.employeeId;
    const target = await attendanceOperationsService.findFirst('employees', { where: { id: input.employee_id, deleted_at: null }, select: { branch_id: true } });
    if (!target) throw new NotFoundError('Employee not found');
    assertRecordAccess(access, { employeeId: input.employee_id, branchId: target.branch_id }, { allowOwn: true });
    if (isOwn && input.status !== 'pending') throw new ForbiddenError('Employees may only submit pending overtime requests');
    const from = new Date(`${input.from_date}T00:00:00.000Z`);
    const to = new Date(`${input.to_date}T00:00:00.000Z`);
    const timeIn = new Date(`1970-01-01T${input.time_in.length === 5 ? `${input.time_in}:00` : input.time_in}Z`);
    const timeOut = new Date(`1970-01-01T${input.time_out.length === 5 ? `${input.time_out}:00` : input.time_out}Z`);
    const hours = calcOvertimeHours(input.from_date, input.to_date, input.time_in, input.time_out, input.break_minutes);
    const created = await attendanceOperationsService.create('overtime_records', {
      data: {
        employee_id: input.employee_id, overtime_type: input.overtime_type,
        from_date: from, to_date: to, time_in: timeIn, time_out: timeOut,
        break_minutes: input.break_minutes, overtime_hours: hours,
        reason: input.reason, remark: input.remark ?? null,
        attachment_url: input.attachment_url ?? null, attachment_name: input.attachment_name ?? null,
        status: input.status, approved_by: input.approver_employee_id ?? null,
        approved_at: input.approval_date ? new Date(`${input.approval_date}T00:00:00.000Z`) : null,
        rejection_reason: input.rejection_reason ?? null, branch_id: target.branch_id,
        created_at: new Date(), updated_at: new Date(),
      },
    });
    await auditOvertime(req, 'created', created.id, target.branch_id, `Created overtime request for employee ${input.employee_id} (${hours}h)`);
    return res.status(201).json({ success: true, data: { ...created, overtime_hours: hours } });
  } catch (error) { next(error); }
});

router.patch('/overtime/:id/status', validateBody(overtimeStatusSchema), async (req, res, next) => {
  try {
    const input = req.body as z.infer<typeof overtimeStatusSchema>;
    const record = await loadOvertime(routeParam(req.params.id));
    const access = await getModuleAccess(req, 'attendance');
    assertRecordAccess(access, { employeeId: record.employee_id, branchId: record.branchId }, { allowOwn: false });
    if (record.employee_id === access.employeeId) throw new ForbiddenError('Self-approval is not allowed');
    if (record.status !== 'pending') throw new ConflictError(`Overtime request is already ${record.status}`);
    // Conditional update so two approvers acting at once cannot both succeed.
    const { count } = await attendanceOperationsService.updateMany('overtime_records', {
      where: { id: record.id, status: 'pending', deleted_at: null },
      data: input.status === 'approved'
        ? { status: 'approved', approved_by: access.employeeId, approved_at: new Date(), rejection_reason: null, updated_at: new Date() }
        : { status: 'rejected', rejection_reason: input.rejection_reason || null, updated_at: new Date() },
    });
    if (!count) throw new ConflictError('Overtime request was decided by someone else');
    await auditOvertime(req, 'updated', record.id, record.branchId, `Updated overtime request #${record.id} to ${input.status}`);
    return res.json({ success: true, data: { id: record.id, status: input.status } });
  } catch (error) { next(error); }
});

router.delete('/overtime/:id', async (req, res, next) => {
  try {
    const record = await loadOvertime(routeParam(req.params.id));
    const access = await getModuleAccess(req, 'attendance');
    const ownPending = record.employee_id === access.employeeId && record.status === 'pending';
    if (!ownPending) assertRecordAccess(access, { employeeId: record.employee_id, branchId: record.branchId }, { allowOwn: false });
    await attendanceOperationsService.update('overtime_records', { where: { id: record.id }, data: { deleted_at: new Date(), updated_at: new Date() } });
    await auditOvertime(req, 'deleted', record.id, record.branchId, `Deleted overtime request #${record.id}`);
    return res.json({ success: true, data: { id: record.id } });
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
    const target = await attendanceOperationsService.findFirst('employees', { where: { id: input.employeeId, deleted_at: null }, select: { branch_id: true } });
    if (input.branchId && input.branchId !== target?.branch_id) return res.status(400).json({ error: { code: 'INVALID_BRANCH', message: 'Branch must match the employee' } });
    if (input.workLocationId) {
      const location = await attendanceOperationsService.findFirst('work_locations', { where: { id: input.workLocationId, deleted_at: null }, select: { branch_id: true } });
      if (!location || location.branch_id !== target?.branch_id) return res.status(400).json({ error: { code: 'INVALID_LOCATION', message: 'Work location must match the employee branch' } });
    }
    const date = new Date(`${input.date}T00:00:00.000Z`);
    const time = new Date(`1970-01-01T${input.time24h.length === 5 ? `${input.time24h}:00` : input.time24h}Z`);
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
    const employeeId = String(req.query.employeeId || '');
    const date = String(req.query.date || '');
    if (!z.string().uuid().safeParse(employeeId).success || !z.iso.date().safeParse(date).success) return res.status(400).json({ error: { code: 'INVALID_QUERY', message: 'Valid employeeId and date are required' } });
    await authorizeAttendanceEmployee(req, employeeId, false);
    const record = await attendanceOperationsService.findFirst('attendance_records', { where: { employee_id: employeeId, date: new Date(`${date}T00:00:00.000Z`), deleted_at: null } });
    return res.json({ success: true, data: record });
  } catch (err) { next(err); }
});

export const attendanceRoutes = router;
