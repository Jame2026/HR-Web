import type { approval_instances, offer_letters, Prisma } from '@prisma/client';
import { ConflictError } from '../../../utils/http-error.js';
import type { ApprovalResult } from '../../approval-flows/services/approval-decision.js';
import type { Actor, Tx } from '../../approval-flows/types/approval-flow.types.js';
import { actorName, assertOneStepPerPerson, completedApprovalSteps } from './hiring-approval.js';

/** An offer keeps its existing statuses and signature boxes, one per completed step. */
const STATUS_BY_COMPLETED_STEPS = ['pending_bu_ceo', 'pending_hr_manager', 'pending_hr_director', 'pending_chairwoman'] as const;
const AWAITING = new Set<string>(STATUS_BY_COMPLETED_STEPS);
const STEP_SIGNERS = ['bu_ceo', 'hr_manager', 'hr_director'] as const;
const STEP_STAMPS = [
  ['salary_approved_by', 'salary_approved_at', 'salary_approval_notes'],
  ['hr_reviewed_by', 'hr_reviewed_at', 'hr_review_notes'],
] as const;

type Decision = { result: ApprovalResult; userId: string; name: string; remark: string };
type Signatures = Record<string, Record<string, unknown>>;

export const isAwaitingOfferApproval = (status: string) => AWAITING.has(status);

function signed(offer: offer_letters, key: string, { result, userId, name, remark }: Decision) {
  const current = (offer.signatories && typeof offer.signatories === 'object' && !Array.isArray(offer.signatories) ? offer.signatories : {}) as Signatures;
  return { ...current, [key]: { ...current[key], name, status: 'approved', comment: remark || null, signed_at: result.at.toISOString(), user_id: userId } };
}

function progressUpdate(instance: approval_instances, offer: offer_letters, decision: Decision) {
  const completed = Math.min(completedApprovalSteps(instance.flow_snapshot, decision.result.nextStep!), STATUS_BY_COMPLETED_STEPS.length - 1);
  const status = STATUS_BY_COMPLETED_STEPS[completed];
  // Still waiting on the same step (more approvers needed): nothing is signed yet.
  if (status === offer.status) return { status };
  const stamp = STEP_STAMPS[completed - 1];
  return {
    status,
    signatories: signed(offer, STEP_SIGNERS[completed - 1], decision),
    ...(stamp && { [stamp[0]]: decision.name, [stamp[1]]: decision.result.at, [stamp[2]]: decision.remark || null }),
  };
}

function closingUpdate(offer: offer_letters, decision: Decision) {
  const { result, name, remark } = decision;
  if (result.status === 'rejected') return { status: 'rejected', rejection_reason: remark || null, decision_at: result.at };
  return {
    status: 'approved', signatories: signed(offer, 'chairwoman', decision),
    management_approved_by: name, management_approved_at: result.at, management_approval_notes: remark || null,
  };
}

/** Called inside the approval decision's transaction: any error here also undoes the decision. */
export async function applyOfferApproval(
  tx: Tx, instance: approval_instances, result: ApprovalResult, actor: Actor, remark: string, fallbackName: string,
) {
  if (result.status === 'cancelled') throw new ConflictError('Delete the offer instead of cancelling its approval');
  const offer = await tx.offer_letters.findFirst({ where: { id: instance.request_id, deleted_at: null } });
  if (!offer) throw new ConflictError('This offer was deleted. Restore it to decide it.');
  if (!isAwaitingOfferApproval(offer.status)) throw new ConflictError('This offer is not awaiting approval');
  if (offer.proposed_by_id && offer.proposed_by_id === actor.employeeId) throw new ConflictError('You cannot decide an offer you proposed');
  if (result.status !== 'rejected') assertOneStepPerPerson(result, actor.userId);

  const decision: Decision = { result, userId: actor.userId, name: await actorName(tx, actor, fallbackName), remark: remark.trim() };
  const update = result.status === 'pending' ? progressUpdate(instance, offer, decision) : closingUpdate(offer, decision);
  const changed = await tx.offer_letters.updateMany({
    where: { id: offer.id, status: offer.status, deleted_at: null },
    data: { ...update, updated_at: result.at } as Prisma.offer_lettersUpdateManyMutationInput,
  });
  if (changed.count !== 1) throw new ConflictError('Another user changed this offer; reload and try again');
  await tx.audit_logs.create({ data: {
    module: 'hire', action: result.status === 'rejected' ? 'rejected' : 'approved', entity_type: 'offer_letter',
    entity_id: offer.id, branch_id: offer.branch_id, actor_name: decision.name,
    description: `Approval flow: ${result.status === 'rejected' ? 'rejected' : 'approved'} step ${result.step} of offer ${offer.offer_number}`,
    metadata: { actor_id: actor.userId },
  } });
}
