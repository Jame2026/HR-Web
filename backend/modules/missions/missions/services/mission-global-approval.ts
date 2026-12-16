import type { Prisma } from '@prisma/client';
import { ConflictError } from '../../../../utils/http-error.js';
import { prepareRequestApproval, startRequestApproval, type ApprovalResult } from '../../../approval-flows/approval-flow.service.js';

type Tx = Prisma.TransactionClient;

export async function createMissionWithApproval(
  tx: Tx, data: Prisma.missionsUncheckedCreateInput, creator: string | null, include?: Prisma.missionsInclude,
) {
  const prepared = await prepareRequestApproval(tx, {
    module: 'mission', employeeId: data.employee_id, branchId: data.branch_id ?? null, creator,
  });
  const mission = await tx.missions.create({
    data: prepared ? { ...data, status: 'pending_approval' } : data,
    include,
  });
  if (!prepared) return mission;

  const approval = await startRequestApproval(tx, prepared, mission.id, {
    title: mission.title,
    fields: [
      { label: 'Mission Type', value: mission.mission_type },
      { label: 'From Date', value: mission.from_date.toISOString().slice(0, 10) },
      { label: 'To Date', value: mission.to_date.toISOString().slice(0, 10) },
      { label: 'Description', value: mission.description || '' },
    ],
    ...(mission.attachment_url && { attachments: [{ name: mission.attachment_name || 'Attachment', url: mission.attachment_url }] }),
  });
  return { ...mission, approval_instance_id: approval.id };
}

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
