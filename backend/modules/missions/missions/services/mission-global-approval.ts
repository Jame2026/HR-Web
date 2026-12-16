import type { Prisma } from '@prisma/client';
import { ConflictError } from '../../../../utils/http-error.js';
import { findRequestApproval, prepareRequestApproval, startRequestApproval, type ApprovalResult } from '../../../approval-flows/approval-flow.service.js';
import { LEGACY_UNAPPROVED_MISSION_STATUSES, MissionStatus } from '../../constants/mission-status.enums.js';

type Tx = Prisma.TransactionClient;

type MissionSummarySource = Pick<Prisma.missionsGetPayload<object>,
  'id' | 'title' | 'mission_type' | 'from_date' | 'to_date' | 'description' | 'attachment_url' | 'attachment_name'>;

/** Picks the employee's mission flow; tells the user to ask for one when none is assigned. */
async function prepareMissionApproval(tx: Tx, employeeId: string, branchId: string | null, creator: string | null) {
  const prepared = await prepareRequestApproval(tx, { module: 'mission', employeeId, branchId, creator });
  if (prepared) return prepared;
  const employee = await tx.employees.findUnique({
    where: { id: employeeId }, select: { first_name: true, last_name: true, display_name: true },
  });
  const name = employee?.display_name?.trim() || [employee?.first_name, employee?.last_name].filter(Boolean).join(' ') || 'this employee';
  throw new ConflictError(`No approval flow is assigned for missions of ${name}. Ask an administrator to assign one in Approval Flows.`);
}

/** Starts the approval with the summary approvers see in their review. */
function startMissionApproval(tx: Tx, prepared: Awaited<ReturnType<typeof prepareMissionApproval>>, mission: MissionSummarySource) {
  return startRequestApproval(tx, prepared, mission.id, {
    title: mission.title,
    fields: [
      { label: 'Mission Type', value: mission.mission_type },
      { label: 'From Date', value: mission.from_date.toISOString().slice(0, 10) },
      { label: 'To Date', value: mission.to_date.toISOString().slice(0, 10) },
      { label: 'Description', value: mission.description || '' },
    ],
    ...(mission.attachment_url && { attachments: [{ name: mission.attachment_name || 'Attachment', url: mission.attachment_url }] }),
  });
}

/**
 * Creates a mission and starts its Global Approval. Every mission needs one: when no active
 * assignment matches the employee, nothing is saved and the user is told to ask for a flow.
 */
export async function createMissionWithApproval(
  tx: Tx, data: Prisma.missionsUncheckedCreateInput, creator: string | null, include?: Prisma.missionsInclude,
) {
  const prepared = await prepareMissionApproval(tx, data.employee_id, data.branch_id ?? null, creator);
  const mission = await tx.missions.create({ data: { ...data, status: MissionStatus.PendingApproval }, include });
  const approval = await startMissionApproval(tx, prepared, mission);
  return { ...mission, approval_instance_id: approval.id };
}

/**
 * Sends a mission saved before approval was required (status todo or in_progress, no approval yet)
 * through the employee's current mission flow, as if it had just been filed. Throws, saving nothing,
 * when the mission already has an approval, no flow is assigned, or nobody is left to approve.
 */
export async function startApprovalForExistingMission(tx: Tx, missionId: string) {
  const mission = await tx.missions.findFirst({ where: { id: missionId, deleted_at: null } });
  if (!mission) throw new ConflictError('Mission not found');
  if (!LEGACY_UNAPPROVED_MISSION_STATUSES.includes(mission.status)) throw new ConflictError(`Mission status is ${mission.status}`);
  if (await findRequestApproval(tx, 'mission', mission.id)) throw new ConflictError('Mission already has an approval');
  const prepared = await prepareMissionApproval(tx, mission.employee_id, mission.branch_id, mission.created_by);
  const moved = await tx.missions.updateMany({
    where: { id: mission.id, status: mission.status, deleted_at: null },
    data: { status: MissionStatus.PendingApproval, updated_at: new Date() },
  });
  if (!moved.count) throw new ConflictError('Mission changed while starting its approval');
  return startMissionApproval(tx, prepared, mission);
}

/** Sets the mission status from an approval result; fails if it is no longer pending or was deleted. */
export async function applyMissionApproval(tx: Tx, id: string, result: ApprovalResult) {
  // A deleted mission keeps its approval so a restore brings it back waiting; until then nobody may decide it.
  const current = await tx.missions.findUnique({ where: { id }, select: { deleted_at: true } });
  if (current?.deleted_at) throw new ConflictError('This mission was deleted. Restore it from the Recycle Bin to decide it.');
  const where = { id, status: MissionStatus.PendingApproval, deleted_at: null };
  if (result.status === 'pending') {
    if (!await tx.missions.findFirst({ where, select: { id: true } })) throw new ConflictError('Mission is no longer pending approval');
    return MissionStatus.PendingApproval;
  }
  const status = result.status;
  const saved = await tx.missions.updateMany({ where, data: { status, updated_at: result.at } });
  if (!saved.count) throw new ConflictError('Mission is no longer pending approval');
  return status;
}
