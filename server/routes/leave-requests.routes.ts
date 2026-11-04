<<<<<<< HEAD
import { Router } from 'express';
=======
import { routeParam } from '../utils/route-param.js';
import { Router, type Request } from 'express';
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
import { z } from 'zod';
import { validateBody } from '../middleware/validation.middleware.js';
import { leaveRequestMutationController } from '../controllers/leave-request-mutation.controller.js';

/** Leave-request create, cancel, delete, and bulk actions, mounted on /leaves. */
const router = Router();
const uuid = z.string().uuid();
const createSchema = z.object({
  employee_id: uuid, leave_type: z.string().trim().min(1).max(100), start_date: z.iso.date(), end_date: z.iso.date(),
  days: z.number().positive().max(366), reason: z.string().max(20000).default(''), status: z.enum(['pending', 'approved']).default('pending'),
}).strict().refine((value) => value.start_date <= value.end_date, { message: 'start_date must not be after end_date', path: ['end_date'] });
const idsSchema = z.object({ ids: z.array(uuid).min(1).max(500) }).strict();

<<<<<<< HEAD
router.post('/', validateBody(createSchema), leaveRequestMutationController.create);
router.post('/bulk-delete', validateBody(idsSchema), leaveRequestMutationController.bulkDelete);
router.post('/bulk-approve', validateBody(idsSchema), leaveRequestMutationController.bulkApprove);
router.post('/:id/cancel', validateBody(z.object({ reason: z.string().trim().max(2000).default('') }).strict()), leaveRequestMutationController.cancel);
router.delete('/:id', leaveRequestMutationController.delete);
=======
type Leave = { id: string; employee_id: string; status: string; reason: string | null; branchId: string | null };

async function loadLeaves(ids: string[]): Promise<Leave[]> {
  const rows = await prisma.leave_requests.findMany({
    where: { id: { in: ids }, deleted_at: null },
    select: { id: true, employee_id: true, status: true, reason: true, employees: { select: { branch_id: true } } },
  });
  if (rows.length !== new Set(ids).size) throw new NotFoundError('Leave request not found');
  return rows.map(({ employees, ...row }) => ({ ...row, branchId: employees.branch_id }));
}

async function actorName(req: Request) {
  const employee = req.user?.employeeId
    ? await prisma.employees.findFirst({ where: { id: req.user.employeeId }, select: { display_name: true, full_name: true, first_name: true, last_name: true } })
    : null;
  return employee?.display_name || employee?.full_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || req.user?.email || 'Unknown';
}

async function audit(req: Request, action: string, entityId: string | null, description: string, branchId: string | null) {
  try {
    await prisma.audit_logs.create({ data: {
      module: 'leave', action, entity_type: 'leave_request', entity_id: entityId, branch_id: branchId,
      actor_name: await actorName(req), actor_role: req.user?.role || 'Staff', description,
    } });
  } catch {
    // Audit must never fail the mutation itself.
  }
}

function invalidate() {
  cacheService.invalidatePrefix('leaves:');
  cacheService.invalidatePrefix('http:');
}

/** Own non-approved requests, or leave module for that branch; approved requests only by a global admin. */
function assertCanDelete(access: ModuleAccess, leave: Leave) {
  if (leave.status === 'approved' && !access.global) throw new ForbiddenError('Only a global administrator can delete approved leave');
  const own = leave.employee_id === access.employeeId;
  if (!own) assertRecordAccess(access, { employeeId: leave.employee_id, branchId: leave.branchId }, { allowOwn: false });
}

router.post('/', validateBody(createSchema), async (req, res, next) => {
  try {
    const input = req.body as z.infer<typeof createSchema>;
    const target = await prisma.employees.findFirst({ where: { id: input.employee_id, deleted_at: null }, select: { id: true, branch_id: true } });
    if (!target) throw new NotFoundError('Employee not found');
    const access = await getModuleAccess(req, 'leave');
    if (input.status === 'approved') {
      // Direct creation skips the approval policy, so it stays with global administrators (the UI's super admin).
      if (!access.global) throw new ForbiddenError('Only a global administrator can create approved leave');
      if (target.id === access.employeeId) throw new ForbiddenError('Self-approval is not allowed');
    } else if (target.id !== access.employeeId) {
      assertRecordAccess(access, { employeeId: target.id, branchId: target.branch_id }, { allowOwn: false });
    }
    const row = await prisma.leave_requests.create({ data: {
      employee_id: target.id, leave_type: input.leave_type,
      start_date: new Date(`${input.start_date}T00:00:00.000Z`), end_date: new Date(`${input.end_date}T00:00:00.000Z`),
      // The column is an integer; round like PostgreSQL's numeric-to-integer cast did for the old direct insert.
      days: Math.max(1, Math.round(input.days)), reason: input.reason, status: input.status,
    } });
    await audit(req, input.status === 'approved' ? 'approved' : 'created', row.id, `${input.status === 'approved' ? 'Created and approved' : 'Submitted'} ${input.leave_type} leave for ${row.days} day(s) (${input.start_date} to ${input.end_date})`, target.branch_id);
    invalidate();
    res.status(201).json({ success: true, data: { ...row, start_date: input.start_date, end_date: input.end_date } });
  } catch (error) { next(error); }
});

router.post('/bulk-delete', validateBody(z.object({ ids: z.array(uuid).min(1).max(500) }).strict()), async (req, res, next) => {
  try {
    const ids = [...new Set(req.body.ids as string[])];
    const access = await getModuleAccess(req, 'leave');
    const leaves = await loadLeaves(ids);
    for (const leave of leaves) assertCanDelete(access, leave);
    const deletedBy = await actorName(req);
    const { count } = await prisma.leave_requests.updateMany({ where: { id: { in: ids }, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: deletedBy } });
    await audit(req, 'deleted', null, `Bulk deleted ${count} leave requests`, access.branchId);
    invalidate();
    res.json({ success: true, data: { count } });
  } catch (error) { next(error); }
});

router.post('/bulk-approve', validateBody(z.object({ ids: z.array(uuid).min(1).max(500) }).strict()), async (req, res, next) => {
  try {
    const ids = [...new Set(req.body.ids as string[])];
    const access = await getModuleAccess(req, 'leave');
    // Bulk approval bypasses the staged approval policy; keep it with global administrators.
    if (!access.global) throw new ForbiddenError('Only a global administrator can bulk approve leave');
    const leaves = await loadLeaves(ids);
    if (leaves.some((leave) => leave.employee_id === access.employeeId)) throw new ForbiddenError('Self-approval is not allowed');
    const notPending = leaves.filter((leave) => leave.status.toLowerCase() !== 'pending');
    if (notPending.length) throw new ConflictError(`${notPending.length} selected request(s) are not pending`);
    const { count } = await prisma.leave_requests.updateMany({ where: { id: { in: ids }, status: { in: ['pending', 'Pending'] }, deleted_at: null }, data: { status: 'approved' } });
    if (count !== ids.length) throw new ConflictError('Some requests were changed by someone else; reload and try again');
    await audit(req, 'approved', null, `Bulk approved ${count} leave requests`, null);
    invalidate();
    res.json({ success: true, data: { count } });
  } catch (error) { next(error); }
});

router.post('/:id/cancel', validateBody(z.object({ reason: z.string().trim().max(2000).default('') }).strict()), async (req, res, next) => {
  try {
    if (!uuid.safeParse(routeParam(req.params.id)).success) throw new ValidationError('Invalid leave request ID');
    const [leave] = await loadLeaves([routeParam(req.params.id)]);
    const access = await getModuleAccess(req, 'leave');
    if (leave.employee_id !== access.employeeId) assertRecordAccess(access, { employeeId: leave.employee_id, branchId: leave.branchId }, { allowOwn: false });
    if (!['pending', 'approved'].includes(leave.status.toLowerCase())) throw new ConflictError(`Leave request is already ${leave.status}`);
    const note = req.body.reason as string;
    const reason = note ? `${leave.reason || ''}\n\n[Cancelled by employee: ${note}]`.trim() : leave.reason;
    const { count } = await prisma.leave_requests.updateMany({ where: { id: leave.id, status: leave.status, deleted_at: null }, data: { status: 'cancelled', reason } });
    if (!count) throw new ConflictError('Leave request was changed by someone else');
    await audit(req, 'cancelled', leave.id, `Cancelled leave request${note ? `: ${note}` : ''}`, leave.branchId);
    invalidate();
    res.json({ success: true, data: { id: leave.id, status: 'cancelled', reason } });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!uuid.safeParse(routeParam(req.params.id)).success) throw new ValidationError('Invalid leave request ID');
    const [leave] = await loadLeaves([routeParam(req.params.id)]);
    const access = await getModuleAccess(req, 'leave');
    assertCanDelete(access, leave);
    await prisma.leave_requests.update({ where: { id: leave.id }, data: { deleted_at: new Date(), deleted_by: await actorName(req) } });
    await audit(req, 'deleted', leave.id, 'Deleted leave request', leave.branchId);
    invalidate();
    res.json({ success: true, data: { id: leave.id } });
  } catch (error) { next(error); }
});
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0

export const leaveRequestRoutes = router;
