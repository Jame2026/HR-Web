import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { assertRecordAccess, getModuleAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';

export class TimeRequestController {
  readonly router = Router();

  constructor() {
    const router = this.router;
    router.use(authenticate);

const idParams = z.object({ id: z.string().uuid() });
const listFilters = z.object({ branchId: z.string().uuid().optional(), status: z.string().optional(), startDate: z.iso.date().optional(), endDate: z.iso.date().optional() });
const requestInput = z.object({
  employee_id: z.string().uuid(),
  branch_id: z.string().uuid().nullable().optional(),
  approver_id: z.string().uuid().nullable().optional(),
  date: z.iso.date(),
  request_type: z.enum(['in', 'out', 'both']),
  requested_time_in: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/).nullable().optional(),
  requested_time_out: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/).nullable().optional(),
  work_location_id: z.string().uuid().nullable().optional(),
  reason: z.string().trim().min(1).max(4000),
  remark: z.string().trim().max(4000).nullable().optional(),
  attachment_url: z.string().max(4000).nullable().optional(),
  attachment_name: z.string().max(1000).nullable().optional(),
});

const include = {
  employees_time_requests_employee_idToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true, avatar_url: true, department: true, division: true, role: true, position: true, site: true, employment_type: true, branch_id: true, reports_to: true } },
  employees_time_requests_approver_idToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true, avatar_url: true } },
  branches: { select: { id: true, name: true } },
  work_locations: { select: { id: true, name: true } },
} as const;

function time(value: string | null | undefined) {
  return value ? new Date(`1970-01-01T${value.length === 5 ? `${value}:00` : value}Z`) : null;
}

function serialize(request: any) {
  const employee = request.employees_time_requests_employee_idToemployees;
  return {
    ...request,
    date: request.date.toISOString().slice(0, 10),
    requested_time_in: request.requested_time_in?.toISOString().slice(11, 19) ?? null,
    requested_time_out: request.requested_time_out?.toISOString().slice(11, 19) ?? null,
    employees: employee,
    approvers: request.employees_time_requests_approver_idToemployees,
    requester_name: employee?.display_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || 'Staff',
  };
}

async function audit(req: any, action: 'created' | 'updated' | 'deleted', request: any, description: string) {
  await prisma.audit_logs.create({ data: {
    module: 'attendance', action, entity_type: 'time_request', entity_id: request.id,
    actor_name: req.user?.email || 'Unknown', actor_role: req.user?.role || 'Staff',
    description, branch_id: request.branch_id,
  } }).catch(() => undefined);
}

async function getRequest(id: string) {
  const request = await prisma.time_requests.findFirst({ where: { id, deleted_at: null }, include });
  if (!request) throw new NotFoundError('Time request not found');
  return request;
}

function listScope(access: ModuleAccess): Record<string, string> | null {
  if (access.global) return {};
  if (access.hasModule) return access.branchId ? { branch_id: access.branchId } : {};
  if (access.employeeId) return { employee_id: access.employeeId };
  return null;
}

async function syncAttendance(request: any, approverName: string) {
  const inTime = request.requested_time_in?.toISOString().slice(11, 19) ?? null;
  const outTime = request.requested_time_out?.toISOString().slice(11, 19) ?? null;
  const existing = await prisma.attendance_records.findFirst({ where: { employee_id: request.employee_id, date: request.date, deleted_at: null } });
  const tag = `[Time Request] Approved by ${approverName} | Reason: ${request.reason}`;
  const hoursWorked = inTime && outTime
    ? Math.max(0, ((Number(outTime.slice(0, 2)) * 60 + Number(outTime.slice(3, 5))) - (Number(inTime.slice(0, 2)) * 60 + Number(inTime.slice(3, 5)))) / 60)
    : existing?.hours_worked;
  const data: any = {
    work_location_id: request.work_location_id || existing?.work_location_id || null,
    clock_in_branch_id: request.branch_id || existing?.clock_in_branch_id || null,
    hours_worked: hoursWorked,
    notes: [existing?.notes, tag].filter(Boolean).join(' | '),
  };
  if (inTime) { data.clock_in = time(inTime); data.status = 'ontime'; data.late_minutes = 0; }
  if (outTime) data.clock_out = time(outTime);
  if (existing) await prisma.attendance_records.update({ where: { id: existing.id }, data });
  else await prisma.attendance_records.create({ data: {
    employee_id: request.employee_id, date: request.date, clock_in: inTime ? time(inTime) : null,
    clock_out: outTime ? time(outTime) : null, clock_in_branch_id: request.branch_id || null,
    work_location_id: request.work_location_id || null, status: 'ontime', late_minutes: 0,
    hours_worked: hoursWorked, notes: tag,
  } });
}

router.get('/', async (req, res, next) => {
  try {
    const input = listFilters.safeParse(req.query);
    if (!input.success) throw new ValidationError('Invalid time-request filters');
    const access = await getModuleAccess(req, 'attendance');
    const scope = listScope(access);
    if (scope === null) return res.json({ success: true, data: [] });
    const where: any = { deleted_at: null, ...scope };
    if (input.data.branchId && access.global) where.branch_id = input.data.branchId;
    if (input.data.status && input.data.status !== 'all') where.status = input.data.status;
    if (input.data.startDate || input.data.endDate) where.date = { ...(input.data.startDate ? { gte: new Date(`${input.data.startDate}T00:00:00.000Z`) } : {}), ...(input.data.endDate ? { lte: new Date(`${input.data.endDate}T00:00:00.000Z`) } : {}) };
    const requests = await prisma.time_requests.findMany({ where, include, orderBy: { created_at: 'desc' } });
    return res.json({ success: true, data: requests.map(serialize) });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const input = requestInput.safeParse(req.body);
    if (!input.success) throw new ValidationError('Invalid time-request data');
    const access = await getModuleAccess(req, 'attendance');
    if (!access.hasModule) throw new ForbiddenError('You do not have permission to create time requests');
    const employee = await prisma.employees.findFirst({ where: { id: input.data.employee_id, deleted_at: null }, select: { branch_id: true } });
    if (!employee) throw new NotFoundError('Employee not found');
    assertRecordAccess(access, { employeeId: input.data.employee_id, branchId: employee.branch_id }, { allowOwn: false });
    const request = await prisma.time_requests.create({ data: {
      ...input.data, branch_id: input.data.branch_id || employee.branch_id, date: new Date(`${input.data.date}T00:00:00.000Z`),
      requested_time_in: time(input.data.requested_time_in), requested_time_out: time(input.data.requested_time_out),
      created_by: req.user!.id, status: 'pending',
    }, include });
    await audit(req, 'created', request, `Created Time Request for employee on ${input.data.date} (${input.data.request_type})`);
    return res.status(201).json({ success: true, data: serialize(request) });
  } catch (error) { next(error); }
});

router.post('/:id/approve', async (req, res, next) => {
  try {
    const parsed = idParams.safeParse(req.params); if (!parsed.success) throw new ValidationError('Invalid time request ID');
    const request = await getRequest(parsed.data.id);
    const access = await getModuleAccess(req, 'attendance');
    assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
    if (request.status !== 'pending') throw new ConflictError(`Time request is already ${request.status}`);
    if (request.employee_id === access.employeeId) throw new ForbiddenError('Self-approval is not allowed');
    const isSupervisor = Boolean(access.employeeId && (request.approver_id === access.employeeId || request.employees_time_requests_employee_idToemployees.reports_to === access.employeeId));
    if (!isSupervisor && !access.global) throw new ForbiddenError('Only the assigned supervisor can approve this request');
    const updated = await prisma.time_requests.update({ where: { id: request.id }, data: { status: 'approved', approved_by: access.employeeId, approved_at: new Date(), updated_at: new Date() }, include });
    await syncAttendance(updated, req.user?.email || 'Administrator');
    await audit(req, 'updated', updated, `Approved Time Request for employee on ${serialize(updated).date} and synced attendance`);
    return res.json({ success: true, data: serialize(updated) });
  } catch (error) { next(error); }
});

router.post('/:id/reject', async (req, res, next) => {
  try {
    const parsed = idParams.safeParse(req.params); const body = z.object({ reason: z.string().trim().min(1).max(4000) }).safeParse(req.body);
    if (!parsed.success || !body.success) throw new ValidationError('Invalid rejection data');
    const request = await getRequest(parsed.data.id);
    const access = await getModuleAccess(req, 'attendance');
    assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
    if (request.status !== 'pending') throw new ConflictError(`Time request is already ${request.status}`);
    if (request.employee_id === access.employeeId) throw new ForbiddenError('Self-rejection is not allowed');
    const isSupervisor = Boolean(access.employeeId && (request.approver_id === access.employeeId || request.employees_time_requests_employee_idToemployees.reports_to === access.employeeId));
    if (!isSupervisor && !access.global) throw new ForbiddenError('Only the assigned supervisor can reject this request');
    const updated = await prisma.time_requests.update({ where: { id: request.id }, data: { status: 'rejected', rejection_reason: body.data.reason, approved_by: access.employeeId, approved_at: new Date(), updated_at: new Date() }, include });
    await audit(req, 'updated', updated, 'Rejected Time Request');
    return res.json({ success: true, data: serialize(updated) });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const parsed = idParams.safeParse(req.params); if (!parsed.success) throw new ValidationError('Invalid time request ID');
    const request = await getRequest(parsed.data.id);
    const access = await getModuleAccess(req, 'attendance');
    const ownPending = request.employee_id === access.employeeId && request.status === 'pending';
    if (!ownPending) assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
    const updated = await prisma.time_requests.update({ where: { id: request.id }, data: { deleted_at: new Date(), updated_at: new Date() } });
    await audit(req, 'deleted', updated, 'Deleted Time Request');
    return res.json({ success: true, data: { id: request.id } });
  } catch (error) { next(error); }
});

  }
}

export const timeRequestController = new TimeRequestController();


