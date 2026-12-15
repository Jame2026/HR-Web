import type { Prisma } from '@prisma/client';
import { ConflictError } from '../../../../utils/http-error.js';
import type { ApprovalResult } from '../../../approval-flows/approval-flow.service.js';

type Tx = Prisma.TransactionClient;

/** Sets the mission status from an approval result (approved becomes todo); fails if it is no longer pending. */
export async function applyMissionApproval(tx: Tx, id: string, result: ApprovalResult) {
  const where = { id, status: 'pending_approval', deleted_at: null };
  if (result.status === 'pending') {
    if (!await tx.missions.findFirst({ where, select: { id: true } })) throw new ConflictError('Mission is no longer pending approval');
    return 'pending_approval';
  }
  const status = result.status === 'approved' ? 'todo' : result.status;
  const saved = await tx.missions.updateMany({ where, data: { status, updated_at: result.at } });
  if (!saved.count) throw new ConflictError('Mission is no longer pending approval');
  return status;
}
