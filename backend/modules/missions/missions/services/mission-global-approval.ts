import { notifyMissionManagers } from './mission-team-notices.js';
import type { Prisma } from '@prisma/client';
import { ConflictError } from '../../../../utils/http-error.js';
import { findRequestApproval, prepareRequestApproval, readApprovalState, startRequestApproval, type Actor, type ApprovalResult } from '../../../approval-flows/approval-flow.service.js';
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
 * Saves one mission for its main employee (chosen in Employee Info, sent first) and their team. Only the main
 * employee's record starts an approval, from the main employee's own flow; the team members' records have none
 * and take its result (see applyMissionApproval). All records share one created_at, which is how a team record
 * finds the approval it follows (see findMissionApproval). Nothing is saved when the main employee has no flow.
 */
export async function createMissionGroupWithApproval(
  tx: Tx, records: Prisma.missionsUncheckedCreateInput[], creator: string | null,
) {
  const [main, ...team] = records;
  if (!main) return [];
  const savedAt = new Date();
  const first = await createMissionWithApproval(tx, { ...main, created_at: savedAt }, creator);
  const rest = [];
  for (const record of team) {
    const mission = await tx.missions.create({ data: { ...record, status: MissionStatus.PendingApproval, created_at: savedAt } });
    rest.push({ ...mission, approval_instance_id: first.approval_instance_id });
  }
  await notifyMissionManagers(tx, first, rest, MissionStatus.PendingApproval);
  return [first, ...rest];
}

type MissionKey = { id: string; assigned_by: string | null; created_at: Date; title: string };

/** Records saved together within this window, with the same details, are one mission (as the list groups them). */
const SAME_SAVE_WINDOW_MS = 2 * 60 * 1000;
const teamKey = (ids: unknown) => (Array.isArray(ids) ? ids.map(String) : []).sort().join(',');
const timeKey = (value: string | null) => value ?? '';

/**
 * Every employee's record of the mission, this one included: same creator, title, type, dates, times and team,
 * saved within two minutes. Deleted records are included, so they follow the mission's result.
 */
export async function findMissionTeam(tx: Tx, id: string) {
  const mission = await tx.missions.findUnique({ where: { id } });
  if (!mission) return [];
  const around = mission.created_at.getTime();
  const candidates = await tx.missions.findMany({
    where: {
      assigned_by: mission.assigned_by, title: mission.title, mission_type: mission.mission_type, mission_for: mission.mission_for,
      from_date: mission.from_date, to_date: mission.to_date,
      created_at: { gte: new Date(around - SAME_SAVE_WINDOW_MS), lte: new Date(around + SAME_SAVE_WINDOW_MS) },
    },
  });
  return candidates.filter((row) => row.id === mission.id || (
    timeKey(row.from_time) === timeKey(mission.from_time) && timeKey(row.to_time) === timeKey(mission.to_time)
    && teamKey(row.team_employee_ids) === teamKey(mission.team_employee_ids)
  ));
}

/** The approval a mission record follows: its own, or (records saved with one shared approval) the first employee's. */
export async function findMissionApproval(tx: Tx, mission: MissionKey) {
  const own = await findRequestApproval(tx, 'mission', mission.id);
  if (own) return own;
  const sameSave = await tx.missions.findMany({
    where: { id: { not: mission.id }, assigned_by: mission.assigned_by, created_at: mission.created_at, title: mission.title },
    select: { id: true },
  });
  if (!sameSave.length) return null;
  return tx.approval_instances.findFirst({ where: { module: 'mission', request_id: { in: sameSave.map((row) => row.id) } } });
}

/**
 * For records that have no approval of their own, the id of the record whose approval they follow
 * (the first employee's record of the same save). Records with no such approval are left out.
 */
export async function findMissionApprovalLeads(tx: Tx, missions: MissionKey[]) {
  const leads = new Map<string, string>();
  if (!missions.length) return leads;
  const sameSave = await tx.missions.findMany({
    where: { OR: missions.map((mission) => ({ assigned_by: mission.assigned_by, created_at: mission.created_at, title: mission.title })) },
    select: { id: true, assigned_by: true, created_at: true, title: true },
  });
  const withApproval = new Set((await tx.approval_instances.findMany({
    where: { module: 'mission', request_id: { in: sameSave.map((row) => row.id) } }, select: { request_id: true },
  })).map((row) => row.request_id));
  for (const mission of missions) {
    const lead = sameSave.find((row) => row.id !== mission.id && withApproval.has(row.id)
      && row.assigned_by === mission.assigned_by && row.title === mission.title
      && row.created_at.getTime() === mission.created_at.getTime());
    if (lead) leads.set(mission.id, lead.id);
  }
  return leads;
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

/**
 * Applies an approval result to the mission: every employee's record still waiting takes the result. New missions
 * have one approval (the main employee's), so the team simply follows it. Older missions gave every employee an
 * approval; there the first final decision decides for all, and the other open approvals are closed with the same
 * result and a note naming whose approval decided it. Deleted records
 * follow too, so a restore brings them back with the mission's status. Refused when the decided record is deleted.
 */
export async function applyMissionApproval(tx: Tx, id: string, result: ApprovalResult, actor: Actor, remark: string) {
  const record = await tx.missions.findUnique({ where: { id }, select: { id: true, deleted_at: true, employee_id: true } });
  if (!record) throw new ConflictError('Mission not found');
  if (record.deleted_at) throw new ConflictError('This mission was deleted. Restore it from the Recycle Bin to decide it.');
  const team = await findMissionTeam(tx, id);
  const waiting = team.filter((row) => row.status === MissionStatus.PendingApproval);
  if (!waiting.some((row) => row.id === id)) throw new ConflictError('Mission is no longer pending approval');
  if (result.status === 'pending') return MissionStatus.PendingApproval;
  const status = result.status;
  await tx.missions.updateMany({
    where: { id: { in: waiting.map((row) => row.id) }, status: MissionStatus.PendingApproval },
    data: { status, updated_at: result.at },
  });
  const lead = waiting.find(row => row.id === id)!;
  if (Array.isArray(lead.team_employee_ids) && lead.team_employee_ids[0] === lead.employee_id) {
    const members = waiting.filter(row => row.created_at.getTime() === lead.created_at.getTime());
    await notifyMissionManagers(tx, lead, members, status);
  }
  const others = await tx.approval_instances.findMany({
    where: { module: 'mission', status: 'pending', request_id: { in: waiting.filter((row) => row.id !== id).map((row) => row.id) } },
  });
  const employee = await tx.employees.findUnique({ where: { id: record.employee_id }, select: { first_name: true, last_name: true, display_name: true } });
  const name = employee?.display_name?.trim() || [employee?.first_name, employee?.last_name].filter(Boolean).join(' ') || 'another employee';
  const action = status === 'approved' ? 'approve' : status === 'rejected' ? 'reject' : 'cancel';
  for (const other of others) {
    const { decisions } = readApprovalState(other);
    const note = `Decided for the whole mission on ${name}'s approval${remark ? `: ${remark}` : ''}`;
    await tx.approval_instances.updateMany({
      where: { id: other.id, version: other.version, status: 'pending' },
      data: {
        status, current_step: null, completed_at: result.at, version: { increment: 1 },
        decisions: [...decisions, { step: other.current_step, userId: actor.userId, employeeId: actor.employeeId, action, remark: note, at: result.at.toISOString() }],
      },
    });
  }
  return status;
}
