import { Router, type Request } from 'express';
import { attendanceController } from '../controllers/attendance.controller.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { CheckInSchema, AttendanceRecordCreateSchema, AttendanceRecordUpdateSchema } from '../validators/attendance.validator.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { prisma } from '../config/database.js';
import { z } from 'zod';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { attendanceRecordAccess, authorizeAttendanceEmployee, getAttendanceScope } from '../middleware/guards/attendance-access.middleware.js';
import { assertRecordAccess, getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { calcOvertimeHours } from '../services/overtime-hours.js';
import { scheduleTemplateRoutes } from './schedule-templates.routes.js';

const router = Router();

router.use(authenticate);
router.use(scheduleTemplateRoutes);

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
const asTime = (value: string) => new Date(`1970-01-01T${value.length === 5 ? `${value}:00` : value}Z`);

async function auditOvertime(req: Request, action: 'created' | 'updated' | 'deleted', id: string, branchId: string | null, description: string) {
  try {
    const actor = req.user?.employeeId
      ? await prisma.employees.findFirst({ where: { id: req.user.employeeId }, select: { display_name: true, full_name: true, first_name: true, last_name: true } })
      : null;
    await prisma.audit_logs.create({ data: {
      module: 'attendance', action, entity_type: 'overtime', entity_id: id, branch_id: branchId, description,
      actor_name: actor?.display_name || actor?.full_name || `${actor?.first_name || ''} ${actor?.last_name || ''}`.trim() || req.user?.email || 'Unknown',
      actor_role: req.user?.role || 'Staff',
    } });
  } catch {
    // Audit must never fail the mutation itself.
  }
}

router.post('/overtime', validateBody(overtimeCreateSchema), async (req, res, next) => {
  try {
    const input = req.body as z.infer<typeof overtimeCreateSchema>;
    const target = await prisma.employees.findFirst({ where: { id: input.employee_id, deleted_at: null }, select: { id: true, branch_id: true } });
    if (!target) throw new NotFoundError('Employee not found');
    const access = await getModuleAccess(req, 'attendance');
    // Employees may log their own overtime as pending; anything else needs attendance access for that branch.
    const ownPending = access.employeeId === target.id && input.status === 'pending';
    if (!ownPending) assertRecordAccess(access, { employeeId: target.id, branchId: target.branch_id }, { allowOwn: false });
    const approvedBy = input.status === 'approved' ? input.approver_employee_id || access.employeeId : null;
    if (approvedBy === target.id) throw new ForbiddenError('Self-approval is not allowed');
    if (approvedBy && !(await prisma.employees.findFirst({ where: { id: approvedBy, deleted_at: null }, select: { id: true } }))) {
      throw new ValidationError('Approver must be an existing employee');
    }
    const hours = calcOvertimeHours(input.from_date, input.to_date, input.time_in, input.time_out, input.break_minutes);
    if (hours <= 0) throw new ValidationError('Overtime period must be greater than 0 hours');
    const row = await prisma.overtime_records.create({ data: {
      employee_id: target.id, branch_id: target.branch_id, overtime_type: input.overtime_type,
      from_date: new Date(`${input.from_date}T00:00:00.000Z`), to_date: new Date(`${input.to_date}T00:00:00.000Z`),
      time_in: asTime(input.time_in), time_out: asTime(input.time_out), break_minutes: input.break_minutes,
      overtime_hours: hours, reason: input.reason, remark: input.remark || null,
      attachment_url: input.attachment_url || null, attachment_name: input.attachment_name || null,
      status: input.status, approved_by: approvedBy,
      approved_at: input.status === 'approved' ? (input.approval_date ? new Date(`${input.approval_date}T00:00:00.000Z`) : new Date()) : null,
      rejection_reason: input.status === 'rejected' ? input.rejection_reason || null : null,
    }, select: { id: true } });
    await auditOvertime(req, 'created', row.id, target.branch_id, `Created overtime request for ${hours} hours (${input.overtime_type})`);
    return res.status(201).json({ success: true, data: { id: row.id, overtime_hours: hours } });
  } catch (error) { next(error); }
});

async function loadOvertime(id: string) {
  if (!z.string().uuid().safeParse(id).success) throw new ValidationError('Invalid overtime ID');
  const row = await prisma.overtime_records.findFirst({
    where: { id, deleted_at: null },
    select: { id: true, status: true, employee_id: true, employees_overtime_records_employee_idToemployees: { select: { branch_id: true } } },
  });
  if (!row) throw new NotFoundError('Overtime record not found');
  return { ...row, branchId: row.employees_overtime_records_employee_idToemployees.branch_id };
}

router.patch('/overtime/:id/status', validateBody(overtimeStatusSchema), async (req, res, next) => {
  try {
    const input = req.body as z.infer<typeof overtimeStatusSchema>;
    const record = await loadOvertime(req.params.id);
    const access = await getModuleAccess(req, 'attendance');
    assertRecordAccess(access, { employeeId: record.employee_id, branchId: record.branchId }, { allowOwn: false });
    if (record.employee_id === access.employeeId) throw new ForbiddenError('Self-approval is not allowed');
    if (record.status !== 'pending') throw new ConflictError(`Overtime request is already ${record.status}`);
    // Conditional update so two approvers acting at once cannot both succeed.
    const { count } = await prisma.overtime_records.updateMany({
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
    const record = await loadOvertime(req.params.id);
    const access = await getModuleAccess(req, 'attendance');
    const ownPending = record.employee_id === access.employeeId && record.status === 'pending';
    if (!ownPending) assertRecordAccess(access, { employeeId: record.employee_id, branchId: record.branchId }, { allowOwn: false });
    await prisma.overtime_records.update({ where: { id: record.id }, data: { deleted_at: new Date(), updated_at: new Date() } });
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
