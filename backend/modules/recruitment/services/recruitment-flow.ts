import type { Request } from 'express';
import { prisma } from '../../../config/database.js';
import { applyApprovalDecisionToModule } from '../../approval-flows/services/approval-module-actions.js';
import { getApprovalDecisionRole, readApprovalState } from '../../approval-flows/services/approval-decision.js';
import type { Tx } from '../../approval-flows/types/approval-flow.types.js';

/** What hiring requisitions and offer letters share when they follow an approval flow. */
export type RecruitmentFlowModule = 'hiring_request' | 'offer_letter';

export function findRecruitmentFlow(module: RecruitmentFlowModule, requestId: string) {
  return prisma.approval_instances.findUnique({ where: { module_request_id: { module, request_id: requestId } } });
}

/**
 * Locks the flow for the rest of the transaction, so no approval can slip in while the record is edited.
 * Returns null when the record follows no flow.
 */
export async function lockRecruitmentFlow(tx: Tx, module: RecruitmentFlowModule, requestId: string) {
  const where = { module, request_id: requestId };
  const locked = await tx.approval_instances.updateMany({ where, data: { updated_at: new Date() } });
  if (!locked.count) return null;
  const instance = await tx.approval_instances.findFirstOrThrow({ where });
  return { id: instance.id, decided: readApprovalState(instance).decisions.length > 0 };
}

export function decideRecruitmentFlow(
  module: RecruitmentFlowModule, req: Request, requestId: string, action: 'approve' | 'reject', reason: string, actorName: string,
) {
  return prisma.$transaction(async (tx) => {
    const instance = await tx.approval_instances.findUniqueOrThrow({ where: { module_request_id: { module, request_id: requestId } } });
    const actor = { userId: req.user!.id, employeeId: req.user!.employeeId ?? null };
    await applyApprovalDecisionToModule(tx, instance, actor, action, reason, actorName);
  });
}

/** Adds `flow_can_decide` to records that follow a flow, so the screen offers buttons only to their reviewers. */
export async function withFlowAccess<T extends { id?: unknown }>(
  module: RecruitmentFlowModule, req: Request, rows: T[],
): Promise<(T & { flow_can_decide?: boolean })[]> {
  if (!rows.length) return rows;
  const instances = await prisma.approval_instances.findMany({
    where: { module, request_id: { in: rows.map((row) => String(row.id)) } },
  });
  if (!instances.length) return rows;
  const actor = { userId: req.user!.id, employeeId: req.user!.employeeId ?? null };
  const access = new Map(instances.map((instance) => {
    const { snapshot, decisions, stage } = readApprovalState(instance);
    const alreadyApproved = decisions.some((item) => item.userId === actor.userId && item.action === 'approve');
    return [instance.request_id, !alreadyApproved && getApprovalDecisionRole(instance, snapshot, stage, actor) === 'step'];
  }));
  return rows.map((row) => (access.has(String(row.id)) ? { ...row, flow_can_decide: access.get(String(row.id)) } : row));
}
