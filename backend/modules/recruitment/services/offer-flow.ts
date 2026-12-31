import type { Request } from 'express';
import { ConflictError } from '../../../utils/http-error.js';
import { findPendingApprovalStage } from '../../approval-flows/policies/approval-policy.js';
import { readApprovalState } from '../../approval-flows/services/approval-decision.js';
import { prepareRequestApproval } from '../../approval-flows/services/approval-flow.service.js';
import { describeApprovalRequest, notifyApprovalUsers } from '../../approval-flows/services/approval-notifications.js';
import { startRequestApproval } from '../../approval-flows/services/approval-request-start.js';
import type { Tx } from '../../approval-flows/types/approval-flow.types.js';

/**
 * New pay terms need every approval again. The same instance is reset, so the approvers, the excluded
 * proposer and the flow itself stay as they were at the start. Earlier decisions go to the audit log.
 */
export async function restartOfferFlow(tx: Tx, instanceId: string, branchId: string | null) {
  const instance = await tx.approval_instances.findUniqueOrThrow({ where: { id: instanceId } });
  const { snapshot, decisions } = readApprovalState(instance);
  const stage = findPendingApprovalStage(snapshot, [])!;
  const restarted = await tx.approval_instances.update({
    where: { id: instanceId },
    data: { decisions: [], current_step: stage.number, status: 'pending', completed_at: null, version: { increment: 1 } },
  });
  await tx.audit_logs.create({ data: {
    module: 'hire', action: 'updated', entity_type: 'offer_letter', entity_id: instance.request_id, branch_id: branchId,
    description: 'Offer approvals restarted after a pay change', metadata: { previous_decisions: decisions },
  } });
  await notifyApprovalUsers(tx, restarted, stage.userIds, describeApprovalRequest(restarted, 'Pay terms changed'), 'Approval required');
}

type NewOffer = { id: string; offer_number: string; candidate_name: string; job_title: string; branch_id: string | null };

/** Starts the assigned approval flow. Without one, the offer follows the built-in four signatures. */
export async function startOfferFlow(tx: Tx, req: Request, offer: NewOffer) {
  const prepared = await prepareRequestApproval(tx, {
    module: 'offer_letter', employeeId: req.user!.employeeId ?? null, branchId: offer.branch_id, creator: req.user!.id,
  });
  if (!prepared) return;
  // A candidate has no supervisor or department head, and the proposer's are not the right approvers.
  if (prepared.reviewerRows.some((row) => row.type === 'supervisor' || row.type === 'department_head')) {
    throw new ConflictError('An offer approval flow may use only role or named-person reviewers');
  }
  // No salary here: this summary also appears in notifications and on the approval page.
  await startRequestApproval(tx, prepared, offer.id, {
    title: `${offer.offer_number} · ${offer.candidate_name}`,
    fields: [{ label: 'Candidate', value: offer.candidate_name }, { label: 'Position', value: offer.job_title }],
  });
}
