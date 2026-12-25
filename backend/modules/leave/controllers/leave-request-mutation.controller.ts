import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { getModuleAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { isGlobalSuperAdmin } from '../../../services/module-access-policy.js';
import { canActForEmployee, isOwnLeave, leaveScope, type LeaveScope, type LeaveTarget } from '../policies/leave-scope.js';
import { assertLeaveTypeAllowed, cleanLeaveReason, findConfiguredLeaveType, followsWorkSchedule, inclusiveCalendarDays } from '../policies/leave-type-rules.js';
import { cacheService } from '../../../services/cache.service.js';
import { leaveRequestMutationService, LeaveRequestMutationService, type LeaveMutationRow } from '../services/leave-request-mutation.service.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { calculateScheduledAnnualLeave } from '../services/annual-leave-schedule.js';

const uuid = z.uuid();
const createSchema = z.object({
  employee_id: uuid, leave_type: z.string().trim().min(1).max(100), start_date: z.iso.date(), end_date: z.iso.date(),
  days: z.number().positive().max(366), reason: z.string().max(2000).default(''), status: z.enum(['pending', 'approved', 'recorded']).default('pending'),
  period: z.enum(['daily', 'hourly', 'half']).optional(),
  start_minute: z.number().int().min(0).max(1439).optional(), end_minute: z.number().int().min(0).max(1439).optional(),
}).strict().refine((value) => value.start_date <= value.end_date, { message: 'start_date must not be after end_date', path: ['end_date'] });
const idsSchema = z.object({ ids: z.array(uuid).min(1).max(500) }).strict();
const deleteReason = z.string().trim().min(1).max(2000);
const deleteSchema = z.object({ reason: deleteReason }).strict();
const bulkDeleteSchema = idsSchema.extend({ reason: deleteReason });
const calculateSchema = z.object({
  employee_id: uuid, start_date: z.iso.date(), end_date: z.iso.date(), period: z.enum(['daily', 'hourly', 'half']),
  start_minute: z.number().int().min(0).max(1439).optional(), end_minute: z.number().int().min(0).max(1439).optional(),
}).strict();

function invalidate() {
  cacheService.invalidatePrefix('leaves:');
  cacheService.invalidatePrefix('attendance:');
  cacheService.invalidatePrefix('http:');
}
type LeaveEmployee = { id: string; branch_id: string | null; reports_to: string | null; line_manager: string | null };

const employeeTarget = (employee: LeaveEmployee): LeaveTarget =>
  ({ employeeId: employee.id, branchId: employee.branch_id, reportsTo: employee.reports_to, lineManager: employee.line_manager });
const leaveTarget = (leave: LeaveMutationRow): LeaveTarget =>
  ({ employeeId: leave.employee_id, branchId: leave.branchId, reportsTo: leave.reportsTo, lineManager: leave.lineManager });

function assertOwnOrManaged(scope: LeaveScope, target: LeaveTarget, message: string) {
  if (!isOwnLeave(scope, target.employeeId) && !canActForEmployee(scope, target)) throw new ForbiddenError(message);
}
export function assertCanDelete(access: Pick<ModuleAccess, 'global'>, scope: LeaveScope, leave: LeaveMutationRow) {
  if ((leave.status === 'approved' || leave.status === 'recorded') && !access.global) throw new ForbiddenError('Only a global administrator can delete approved or recorded leave');
  if (!access.global && isOwnLeave(scope, leave.employee_id) && leave.status.toLowerCase() !== 'pending') throw new ForbiddenError('You can only delete your leave request while it is pending');
  assertOwnOrManaged(scope, leaveTarget(leave), 'You cannot delete leave for this employee');
}
export function assertCanVoid(access: Pick<ModuleAccess, 'global' | 'isSuperAdmin'>, scope: LeaveScope, leave: LeaveMutationRow) {
  if (isGlobalSuperAdmin(access)) return;
  const self = scope.employee?.id;
  if (!self || ![leave.reportsTo, leave.headOfDepartmentId].includes(self)) {
    throw new ForbiddenError("Only the employee's line manager, Head of Department or a Super Admin can void this leave request");
  }
}
function assertCanCreate(access: ModuleAccess, scope: LeaveScope, target: LeaveEmployee, status: 'pending' | 'approved' | 'recorded') {
  if (status === 'approved' || status === 'recorded') {
    if (!access.global) throw new ForbiddenError('Only a global administrator can create approved or recorded leave');
    if (target.id === access.employeeId) throw new ForbiddenError('Self-approval is not allowed');
    return;
  }
  assertOwnOrManaged(scope, employeeTarget(target), 'You cannot request leave for this employee');
}

export class LeaveRequestMutationController {
  constructor(private readonly service: LeaveRequestMutationService = leaveRequestMutationService) {}

  calculate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = calculateSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid annual leave calculation', z.flattenError(parsed.error));
      const target = await this.service.findEmployee(parsed.data.employee_id);
      if (!target) throw new NotFoundError('Employee not found');
      assertOwnOrManaged(await leaveScope(req), employeeTarget(target), 'You cannot calculate leave for this employee');
      return res.json({ success: true, data: await calculateScheduledAnnualLeave(parsed.data) });
    } catch (error) { next(error); }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid leave request', z.flattenError(parsed.error));
      const input = parsed.data;
      const isAnnual = ['annual', 'annual leave', 'al'].includes(input.leave_type.trim().toLowerCase());
      const period = isAnnual ? input.period ?? 'daily' : undefined;
      const preparing = Promise.all([
        this.service.fingerprint(input.employee_id),
        followsWorkSchedule(input.leave_type) ? calculateScheduledAnnualLeave({ employee_id: input.employee_id, start_date: input.start_date, end_date: input.end_date, period: period ?? 'daily', start_minute: input.start_minute, end_minute: input.end_minute }) : null,
      ]);
      preparing.catch(() => undefined);
      const [target, access, scope, leaveType] = await Promise.all([
        this.service.findEmployee(input.employee_id),
        getModuleAccess(req, 'leave'),
        leaveScope(req),
        findConfiguredLeaveType(input.leave_type),
      ]);
      if (!target) throw new NotFoundError('Employee not found');
      assertCanCreate(access, scope, target, input.status);
      assertLeaveTypeAllowed(leaveType, target);
      if (input.period && !isAnnual) throw new ValidationError('Leave periods are supported for annual leave only');
      const [fingerprint, calculated] = await preparing;
      const requestDays = calculated?.days ?? inclusiveCalendarDays(input.start_date, input.end_date);
      const row = await this.service.create({
        employeeId: target.id, leaveType: input.leave_type, startDate: input.start_date, endDate: input.end_date,
        days: requestDays, reason: cleanLeaveReason(input.reason), status: input.status,
        period: period ? { period, start_minute: period === 'daily' ? null : input.start_minute ?? null, end_minute: period === 'daily' ? null : input.end_minute ?? null } : undefined,
        approval: { creatorUserId: req.user?.id ?? null, branchId: target.branch_id },
        fingerprint,
      });
      if (input.status === 'approved' && req.user?.employeeId) {
        // Direct approval must still record who approved it, so the row shows an approver.
        await this.service.recordApprovalEvent(row.id, req.user.employeeId, 'direct-create', 'Created and approved');
      }
      const auditAction = input.status === 'approved' ? 'approved' : 'created';
      const auditVerbs = { recorded: 'Recorded', approved: 'Created and approved', pending: 'Submitted' } as const;
      void this.service.audit(req, auditAction, row.id, `${auditVerbs[input.status]} ${input.leave_type} leave for ${row.days} day(s) (${input.start_date} to ${input.end_date})`, target.branch_id);
      invalidate();
      return res.status(201).json({ success: true, data: { ...row, start_date: input.start_date, end_date: input.end_date } });
    } catch (error) { next(error); }
  };

  bulkDelete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = bulkDeleteSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Leave request IDs and a delete reason (up to 2000 characters) are required', z.flattenError(parsed.error));
      const ids = [...new Set(parsed.data.ids)];
      const [access, scope, leaves, actorName] = await Promise.all([
        getModuleAccess(req, 'leave'), leaveScope(req), this.service.loadLeaves(ids), this.service.actorName(req),
      ]);
      for (const leave of leaves) assertCanDelete(access, scope, leave);
      const { count } = await this.service.deleteWithReason(leaves, parsed.data.reason, { name: actorName, role: req.user?.role || 'Staff' });
      invalidate();
      return res.json({ success: true, data: { count } });
    } catch (error) { next(error); }
  };

  bulkApprove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = idsSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid leave request IDs', z.flattenError(parsed.error));
      const ids = [...new Set(parsed.data.ids)];
      const access = await getModuleAccess(req, 'leave');
      if (!access.global) throw new ForbiddenError('Only a global administrator can bulk approve leave');
      const leaves = await this.service.loadLeaves(ids);
      if (leaves.some((leave) => leave.employee_id === access.employeeId)) throw new ForbiddenError('Self-approval is not allowed');
      const notPending = leaves.filter((leave) => leave.status.toLowerCase() !== 'pending');
      if (notPending.length) throw new ConflictError(`${notPending.length} selected request(s) are not pending`);
      const { count } = await this.service.bulkApprove(ids, { userId: req.user!.id, employeeId: req.user?.employeeId ?? null });
      if (count !== ids.length) throw new ConflictError('Some requests were changed by someone else; reload and try again');
      await this.service.audit(req, 'approved', null, `Bulk approved ${count} leave requests`, null);
      invalidate();
      return res.json({ success: true, data: { count } });
    } catch (error) { next(error); }
  };

  cancel = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!uuid.safeParse((req.params.id as string)).success) throw new ValidationError('Invalid leave request ID');
      const body = z.object({ reason: z.string().trim().max(2000).default('') }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid cancellation reason', z.flattenError(body.error));
      const leaveId = req.params.id as string;
      const [[leave], scope, access] = await Promise.all([
        this.service.loadLeaves([leaveId]),
        leaveScope(req),
        getModuleAccess(req, 'leave'),
      ]);
      const voidedByOther = !isOwnLeave(scope, leave.employee_id);
      const actor = { userId: req.user!.id, employeeId: req.user?.employeeId ?? null };
      if (voidedByOther) assertCanVoid(access, scope, leave);
      if (!['pending', 'approved', 'recorded'].includes(leave.status.toLowerCase())) throw new ConflictError(`Leave request is already ${leave.status}`);
      if (!voidedByOther && leave.status.toLowerCase() !== 'pending') throw new ForbiddenError('Approved or recorded leave can only be voided by your line manager or Head of Department');
      const note = body.data.reason;
      if (voidedByOther && !note) throw new ValidationError('A reason is required to void a leave request');
      const actorName = voidedByOther ? await this.service.actorName(req) : undefined;
      const label = voidedByOther ? `Voided by ${actorName}` : 'Cancelled by employee';
      const reason = note ? `${leave.reason || ''}\n\n[${label}: ${note}]`.trim() : leave.reason;
      const remark = note || (voidedByOther ? `Voided by ${actorName}` : 'Cancelled by employee');
      const { count } = await this.service.cancel(leave.id, leave.status, reason, actor, remark,
        voidedByOther && isGlobalSuperAdmin(access) ? { name: actorName! } : undefined);
      if (!count) throw new ConflictError('Leave request was changed by someone else');
      const auditNote = note ? `: ${note}` : '';
      invalidate();
      void this.service.audit(req, 'cancelled', leave.id, `${voidedByOther ? 'Voided' : 'Cancelled'} leave request${auditNote}`, leave.branchId, actorName);
      return res.json({ success: true, data: { id: leave.id, status: 'cancelled', reason } });
    } catch (error) { next(error); }
  };

  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!uuid.safeParse((req.params.id as string)).success) throw new ValidationError('Invalid leave request ID');
      const body = deleteSchema.safeParse(req.body ?? {});
      if (!body.success) throw new ValidationError('A delete reason is required (up to 2000 characters)', z.flattenError(body.error));
      const [[leave], access, scope, actorName] = await Promise.all([
        this.service.loadLeaves([(req.params.id as string)]),
        getModuleAccess(req, 'leave'),
        leaveScope(req),
        this.service.actorName(req),
      ]);
      assertCanDelete(access, scope, leave);
      await this.service.deleteWithReason([leave], body.data.reason, { name: actorName, role: req.user?.role || 'Staff' });
      invalidate();
      return res.json({ success: true, data: { id: leave.id } });
    } catch (error) { next(error); }
  };
}

export const leaveRequestMutationController = new LeaveRequestMutationController();
