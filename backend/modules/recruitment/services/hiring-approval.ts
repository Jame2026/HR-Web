import type { approval_instances, hiring_requests, Prisma } from '@prisma/client';
import { ConflictError } from '../../../utils/http-error.js';
import type { ApprovalResult } from '../../approval-flows/services/approval-decision.js';
import type { Actor, Tx } from '../../approval-flows/types/approval-flow.types.js';

/** A requisition keeps its existing statuses, one per completed step, so the current screen stays meaningful. */
const STATUS_BY_COMPLETED_STEPS = ['pending', 'pending_hr_review', 'pending_hr_admin_review', 'pending_chairman_review'] as const;
const CLOSED = new Set(['approved', 'rejected', 'fulfilled']);
const STAMPS = [
  ['branch_approved_by', 'branch_approved_at'],
  ['hr_reviewed_by', 'hr_reviewed_at'],
  ['hr_admin_approved_by', 'hr_admin_approved_at'],
] as const;

export function createHiringJobPosting(tx: Tx, request: hiring_requests) {
  return tx.job_postings.create({ data: {
    title: request.title, department: request.department, branch_id: request.branch_id,
    type: request.employment_type || 'full-time', salary_min: request.salary_min, salary_max: request.salary_max,
    description: request.justification ? `Approved Requisition: ${request.justification}` : null,
    status: 'active',
  } });
}

/** Approval steps finished before the one now waiting. Copy-only (CC) steps do not count. */
export function completedApprovalSteps(flowSnapshot: unknown, waitingStep: number) {
  const stages = (flowSnapshot as { stages: { number: number; mode: string }[] }).stages;
  return stages.filter((stage) => stage.mode !== 'CC' && stage.number < waitingStep).length;
}

export function assertOneStepPerPerson(result: ApprovalResult, userId: string) {
  const steps = new Set(result.decisions.filter((item) => item.userId === userId && item.action === 'approve').map((item) => item.step));
  if (steps.size > 1) throw new ConflictError('You already approved another step of this request');
}

export async function actorName(tx: Tx, actor: Actor, fallback: string) {
  if (!actor.employeeId) return fallback;
  const employee = await tx.employees.findFirst({
    where: { id: actor.employeeId }, select: { display_name: true, first_name: true, last_name: true },
  });
  return employee?.display_name?.trim() || [employee?.first_name, employee?.last_name].filter(Boolean).join(' ') || fallback;
}

function progressUpdate(instance: approval_instances, request: hiring_requests, result: ApprovalResult, name: string) {
  const completed = completedApprovalSteps(instance.flow_snapshot, result.nextStep!);
  const update: Record<string, unknown> = { status: STATUS_BY_COMPLETED_STEPS[Math.min(completed, STATUS_BY_COMPLETED_STEPS.length - 1)] };
  const stamp = STAMPS[completed - 1];
  if (stamp && !request[stamp[0]]) Object.assign(update, { [stamp[0]]: name, [stamp[1]]: result.at });
  if (update.status !== request.status) update.stage_entered_at = result.at;
  return update;
}

function closingUpdate(result: ApprovalResult, name: string, remark: string) {
  const reviewed = { reviewed_by: name, reviewed_at: result.at, stage_entered_at: result.at };
  return result.status === 'approved'
    ? { ...reviewed, status: 'approved', chairman_approved_by: name, chairman_approved_at: result.at }
    : { ...reviewed, status: 'rejected', rejection_reason: remark.trim() || null };
}

/** Called inside the approval decision's transaction: any error here also undoes the decision. */
export async function applyHiringApproval(
  tx: Tx, instance: approval_instances, result: ApprovalResult, actor: Actor, remark: string, fallbackName: string,
) {
  if (result.status === 'cancelled') throw new ConflictError('Delete the requisition instead of cancelling its approval');
  const request = await tx.hiring_requests.findFirst({ where: { id: instance.request_id, deleted_at: null } });
  if (!request) throw new ConflictError('This requisition was deleted. Restore it from the Recycle Bin to decide it.');
  if (CLOSED.has(request.status)) throw new ConflictError('This requisition is not awaiting a decision');
  if (result.status !== 'rejected') assertOneStepPerPerson(result, actor.userId);

  const name = await actorName(tx, actor, fallbackName);
  const update = result.status === 'pending'
    ? progressUpdate(instance, request, result, name)
    : closingUpdate(result, name, remark);
  const changed = await tx.hiring_requests.updateMany({
    where: { id: request.id, status: request.status, deleted_at: null }, data: update as Prisma.hiring_requestsUncheckedUpdateManyInput,
  });
  if (changed.count !== 1) throw new ConflictError('Another reviewer has already changed this requisition');

  if (result.status === 'approved') {
    const job = await createHiringJobPosting(tx, request);
    await tx.hiring_requests.update({ where: { id: request.id }, data: { job_posting_id: job.id } });
  }
  await tx.audit_logs.create({ data: {
    module: 'hire', action: result.status === 'rejected' ? 'rejected' : 'approved', entity_type: 'hiring_request',
    entity_id: request.id, branch_id: request.branch_id, actor_name: name,
    description: `Approval flow: ${result.status === 'rejected' ? 'rejected' : 'approved'} step ${result.step} of hiring requisition ${request.requisition_id || request.id}`,
    metadata: { actor_id: actor.userId },
  } });
}
