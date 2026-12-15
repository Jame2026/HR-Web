import type { Request } from 'express';
import { prisma } from '../../../config/database.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { actorDisplayName } from '../../../services/actor-name.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import type { BranchWriteContext } from '../../../controllers/branch-record-router.controller.js';

const LOCKED_RUN_STATUSES = new Set(['approved', 'processed']);
const DECIDED_RUN_STATUSES = new Set(['approved', 'rejected', 'processed']);
const DECIDED_EXPENSE_STATUSES = new Set(['approved', 'paid', 'rejected']);

const actorKey = (req: Request) => req.user?.email || req.user!.id;

async function actorIdentities(req: Request) {
  const values = [req.user?.email, req.user?.id, await actorDisplayName(req)];
  return new Set(values.filter((value): value is string => Boolean(value)).map((value) => value.trim().toLowerCase()));
}

async function isActor(req: Request, value: unknown) {
  return typeof value === 'string' && (await actorIdentities(req)).has(value.trim().toLowerCase());
}

async function canApprovePayroll(req: Request, branchId: string | null) {
  const access = await getModuleAccess(req, 'payroll-approval');
  return access.global || (access.hasModule && (!access.branchId || access.branchId === branchId));
}

export async function payrollRunWrite({ req, action, data, row, branchId }: BranchWriteContext) {
  if (action === 'create') {
    data.submitted_by = actorKey(req);
    data.submitted_at = new Date();
    return;
  }
  if (!row) return;
  if (LOCKED_RUN_STATUSES.has(row.status)) {
    if (action === 'delete') throw new ConflictError('Approved or processed payroll runs cannot be deleted');
    if (Object.keys(data).some((key) => key !== 'status') || data.status !== 'draft') {
      throw new ConflictError('Approved or processed payroll runs cannot be changed; move the run back to draft first');
    }
    if (!(await canApprovePayroll(req, branchId))) throw new ForbiddenError('Payroll approval access is required to reopen this run');
    return;
  }
  if (action !== 'update') return;
  delete data.submitted_by;
  delete data.submitted_at;
  if (typeof data.status === 'string' && DECIDED_RUN_STATUSES.has(data.status) && await isActor(req, row.submitted_by)) {
    throw new ForbiddenError('You cannot approve or reject a payroll run you submitted');
  }
}

export async function payrollApprovalWrite({ req, action, data, row }: BranchWriteContext) {
  if (action === 'delete') return;
  if (action === 'update') {
    delete data.approver_name;
    delete data.approver_role;
    delete data.acted_at;
  }
  const deciding = typeof data.status === 'string' && data.status !== 'pending';
  if (!deciding) return;
  const runId = (data.run_id ?? row?.run_id) as string | undefined;
  const run = runId ? await prisma.payroll_runs.findFirst({ where: { id: runId }, select: { submitted_by: true } }) : null;
  if (!run) throw new NotFoundError('Payroll run not found');
  if (await isActor(req, run.submitted_by)) throw new ForbiddenError('You cannot approve or reject a payroll run you submitted');
  data.approver_name = await actorDisplayName(req);
  data.approver_role = req.user?.role || 'Staff';
  data.acted_at = new Date();
}

export async function expenseWrite({ req, action, data, row }: BranchWriteContext) {
  if (action === 'create') {
    if (data.status !== undefined && data.status !== 'pending') throw new ValidationError('New expenses must start as pending');
    data.submitted_by = actorKey(req);
    return;
  }
  if (action !== 'update' || !row) return;
  delete data.submitted_by;
  const changingDecision = typeof data.status === 'string' && data.status !== row.status && DECIDED_EXPENSE_STATUSES.has(data.status);
  if (changingDecision && await isActor(req, row.submitted_by)) throw new ForbiddenError('You cannot approve your own expense');
}

export function policyWrite({ req, action, data }: BranchWriteContext) {
  if (action !== 'delete') data.updated_by = actorKey(req);
}

export async function assertSelfEnrollablePlan(data: Record<string, unknown>, owner: { employeeId: string; branchId: string | null }) {
  if (typeof data.plan_id !== 'string') throw new ValidationError('plan_id is required');
  const plan = await prisma.benefit_plans.findFirst({ where: { id: data.plan_id }, select: { status: true, branch_id: true } });
  if (!plan) throw new NotFoundError('Benefit plan not found');
  if (plan.status !== 'active') throw new ForbiddenError('This benefit plan is not open for enrolment');
  if (plan.branch_id && plan.branch_id !== owner.branchId) throw new ForbiddenError('This benefit plan is not available in your branch');
}
