import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { assertRecordAccess, getModuleAccess, type ModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { cacheService } from '../services/cache.service.js';
import { leaveRequestMutationService, LeaveRequestMutationService, type LeaveMutationRow } from '../services/leave-request-mutation.service.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';

const uuid = z.string().uuid();
const createSchema = z.object({
  employee_id: uuid, leave_type: z.string().trim().min(1).max(100), start_date: z.iso.date(), end_date: z.iso.date(),
  days: z.number().positive().max(366), reason: z.string().max(20000).default(''), status: z.enum(['pending', 'approved']).default('pending'),
}).strict().refine((value) => value.start_date <= value.end_date, { message: 'start_date must not be after end_date', path: ['end_date'] });
const idsSchema = z.object({ ids: z.array(uuid).min(1).max(500) }).strict();

function invalidate() {
  cacheService.invalidatePrefix('leaves:');
  cacheService.invalidatePrefix('http:');
}
function assertCanDelete(access: ModuleAccess, leave: LeaveMutationRow) {
  if (leave.status === 'approved' && !access.global) throw new ForbiddenError('Only a global administrator can delete approved leave');
  if (leave.employee_id !== access.employeeId) assertRecordAccess(access, { employeeId: leave.employee_id, branchId: leave.branchId }, { allowOwn: false });
}

export class LeaveRequestMutationController {
  constructor(private service: LeaveRequestMutationService = leaveRequestMutationService) {}

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid leave request', parsed.error.flatten());
      const input = parsed.data;
      const target = await this.service.findEmployee(input.employee_id);
      if (!target) throw new NotFoundError('Employee not found');
      const access = await getModuleAccess(req, 'leave');
      if (input.status === 'approved') {
        if (!access.global) throw new ForbiddenError('Only a global administrator can create approved leave');
        if (target.id === access.employeeId) throw new ForbiddenError('Self-approval is not allowed');
      } else if (target.id !== access.employeeId) assertRecordAccess(access, { employeeId: target.id, branchId: target.branch_id }, { allowOwn: false });
      const row = await this.service.create(target.id, input.leave_type, input.start_date, input.end_date, input.days, input.reason, input.status);
      await this.service.audit(req, input.status === 'approved' ? 'approved' : 'created', row.id, `${input.status === 'approved' ? 'Created and approved' : 'Submitted'} ${input.leave_type} leave for ${row.days} day(s) (${input.start_date} to ${input.end_date})`, target.branch_id);
      invalidate();
      return res.status(201).json({ success: true, data: { ...row, start_date: input.start_date, end_date: input.end_date } });
    } catch (error) { next(error); }
  };

  bulkDelete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = idsSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid leave request IDs', parsed.error.flatten());
      const ids = [...new Set(parsed.data.ids)];
      const access = await getModuleAccess(req, 'leave');
      const leaves = await this.service.loadLeaves(ids);
      for (const leave of leaves) assertCanDelete(access, leave);
      const { count } = await this.service.bulkDelete(ids, await this.service.actorName(req));
      await this.service.audit(req, 'deleted', null, `Bulk deleted ${count} leave requests`, access.branchId);
      invalidate();
      return res.json({ success: true, data: { count } });
    } catch (error) { next(error); }
  };

  bulkApprove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = idsSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid leave request IDs', parsed.error.flatten());
      const ids = [...new Set(parsed.data.ids)];
      const access = await getModuleAccess(req, 'leave');
      if (!access.global) throw new ForbiddenError('Only a global administrator can bulk approve leave');
      const leaves = await this.service.loadLeaves(ids);
      if (leaves.some((leave) => leave.employee_id === access.employeeId)) throw new ForbiddenError('Self-approval is not allowed');
      const notPending = leaves.filter((leave) => leave.status.toLowerCase() !== 'pending');
      if (notPending.length) throw new ConflictError(`${notPending.length} selected request(s) are not pending`);
      const { count } = await this.service.bulkApprove(ids);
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
      if (!body.success) throw new ValidationError('Invalid cancellation reason', body.error.flatten());
      const [leave] = await this.service.loadLeaves([(req.params.id as string)]);
      const access = await getModuleAccess(req, 'leave');
      if (leave.employee_id !== access.employeeId) assertRecordAccess(access, { employeeId: leave.employee_id, branchId: leave.branchId }, { allowOwn: false });
      if (!['pending', 'approved'].includes(leave.status.toLowerCase())) throw new ConflictError(`Leave request is already ${leave.status}`);
      const note = body.data.reason;
      const reason = note ? `${leave.reason || ''}\n\n[Cancelled by employee: ${note}]`.trim() : leave.reason;
      const { count } = await this.service.cancel(leave.id, leave.status, reason);
      if (!count) throw new ConflictError('Leave request was changed by someone else');
      await this.service.audit(req, 'cancelled', leave.id, `Cancelled leave request${note ? `: ${note}` : ''}`, leave.branchId);
      invalidate();
      return res.json({ success: true, data: { id: leave.id, status: 'cancelled', reason } });
    } catch (error) { next(error); }
  };

  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!uuid.safeParse((req.params.id as string)).success) throw new ValidationError('Invalid leave request ID');
      const [leave] = await this.service.loadLeaves([(req.params.id as string)]);
      const access = await getModuleAccess(req, 'leave');
      assertCanDelete(access, leave);
      await this.service.delete(leave.id, await this.service.actorName(req));
      await this.service.audit(req, 'deleted', leave.id, 'Deleted leave request', leave.branchId);
      invalidate();
      return res.json({ success: true, data: { id: leave.id } });
    } catch (error) { next(error); }
  };
}

export const leaveRequestMutationController = new LeaveRequestMutationController();
