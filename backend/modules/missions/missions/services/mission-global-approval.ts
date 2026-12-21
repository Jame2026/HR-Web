import { missionAttachments } from './mission-attachments.js';
import { randomUUID } from 'node:crypto';
import { notifyMissionAssignees, notifyMissionManagers } from './mission-team-notices.js';
import type { Prisma } from '@prisma/client';
import { ConflictError } from '../../../../utils/http-error.js';
import { findRequestApproval, prepareRequestApproval, readApprovalState, startRequestApproval, type Actor, type ApprovalResult } from '../../../approval-flows/services/approval-flow.service.js';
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
    ...(mission.attachment_url && { attachments: missionAttachments(mission.attachment_url, mission.attachment_name) }),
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
  const mission = await tx.missions.create({ data: { ...data, mission_group_id: randomUUID(), status: MissionStatus.PendingApproval }, include });
  const approval = await startMissionApproval(tx, prepared, mission);
  const team = Array.isArray(mission.team_employee_ids) ? mission.team_employee_ids.filter((id): id is string => typeof id === 'string') : [];
  await notifyMissionAssignees(tx, mission, [mission.employee_id, ...team]);
  return { ...mission, approval_instance_id: approval.id };
}

/**
 * Saves one mission for its main employee (chosen in Employee Info, sent first) and their team. Only the main
 * employee's record starts an approval, from the main employee's own flow; the team members' records have none
 * and take its result (see applyMissionApproval). The lead generates the group UUID shared by all members.
 * Nothing is saved when the main employee has no flow.
 */
export async function createMissionGroupWithApproval(
  tx: Tx, records: Prisma.missionsUncheckedCreateInput[], creator: string | null, leadInclude?: Prisma.missionsInclude,
) {
  const [main, ...team] = records;
  if (!main) return [];
  const savedAt = new Date();
  const first = await createMissionWithApproval(tx, { ...main, team_employee_ids: records.map(row => row.employee_id), created_at: savedAt }, creator, leadInclude);
  const rest = [];
  for (const record of team) {
    const mission = await tx.missions.create({ data: { ...record, mission_group_id: first.mission_group_id, status: MissionStatus.PendingApproval, created_at: savedAt } });
    rest.push({ ...mission, approval_instance_id: first.approval_instance_id });
  }
  await notifyMissionManagers(tx, first, rest, MissionStatus.PendingApproval);
  return [first, ...rest];
}

type MissionKey = Pick<Prisma.missionsGetPayload<object>, 'id' | 'mission_group_id' | 'assigned_by' | 'created_at' | 'title'>;

function saveKey(row: MissionKey) {
  return row.mission_group_id ?? JSON.stringify([row.assigned_by, row.created_at, row.title]);
}

/** Scope team expansion and approval lookup to the same submission. Legacy keys never match UUID rows. */
export function missionGroupScope(rows: MissionKey[]): Prisma.missionsWhereInput {
  const groups = new Set<string>();
  const legacy = new Map<string, Prisma.missionsWhereInput>();
  for (const row of rows) {
    if (row.mission_group_id) groups.add(row.mission_group_id);
    else legacy.set(saveKey(row), { assigned_by: row.assigned_by, created_at: row.created_at, title: row.title });
  }
  const OR: Prisma.missionsWhereInput[] = [];
  if (groups.size) OR.push({ mission_group_id: { in: [...groups] } });
  if (legacy.size) OR.push({ mission_group_id: null, OR: [...legacy.values()] });
  return { OR };
}

// Older submissions could save each member at a slightly different time.
const SAME_SAVE_WINDOW_MS = 2 * 60 * 1000;
const teamKey = (ids: unknown) => (Array.isArray(ids) ? ids.map(String) : []).sort().join(',');
const timeKey = (value: string | null) => value ?? '';

/** Include soft-deleted members so restoring them preserves the decision. */
export async function findMissionTeam(tx: Tx, id: string) {
  const mission = await tx.missions.findUnique({ where: { id } });
  if (!mission) return [];
  if (mission.mission_group_id) {
    return tx.missions.findMany({ where: { mission_group_id: mission.mission_group_id } });
  }
  const around = mission.created_at.getTime();
  const candidates = await tx.missions.findMany({
    where: {
      mission_group_id: null, assigned_by: mission.assigned_by, title: mission.title, mission_type: mission.mission_type, mission_for: mission.mission_for,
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
    where: { id: { not: mission.id }, ...missionGroupScope([mission]) },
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
    where: missionGroupScope(missions),
    select: { id: true, mission_group_id: true, assigned_by: true, created_at: true, title: true },
  });
  const withApproval = new Set((await tx.approval_instances.findMany({
    where: { module: 'mission', request_id: { in: sameSave.map((row) => row.id) } }, select: { request_id: true },
  })).map((row) => row.request_id));
  const leadByGroup = new Map<string, string>();
  for (const row of sameSave) {
    const key = saveKey(row);
    if (withApproval.has(row.id) && !leadByGroup.has(key)) leadByGroup.set(key, row.id);
  }
  for (const mission of missions) {
    const lead = leadByGroup.get(saveKey(mission));
    if (lead && lead !== mission.id) leads.set(mission.id, lead);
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
  if (mission.mission_group_id) throw new ConflictError('Only legacy missions can start a separate approval');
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
export async function applyMissionApproval(tx: Tx, id: string, result: ApprovalResult, actor: Actor, remark: string, reviewerVoid = false) {
  const record = await tx.missions.findUnique({ where: { id }, select: { id: true, deleted_at: true, employee_id: true } });
  if (!record) throw new ConflictError('Mission not found');
  if (record.deleted_at) throw new ConflictError('This mission was deleted. Restore it from the Recycle Bin to decide it.');
  const team = await findMissionTeam(tx, id);
  const waiting = team.filter((row) => row.status === MissionStatus.PendingApproval);
  if (!waiting.some((row) => row.id === id)) throw new ConflictError('Mission is no longer pending approval');
  if (result.status === 'pending') return MissionStatus.PendingApproval;
  const status = reviewerVoid ? MissionStatus.Voided : result.status;
  await tx.missions.updateMany({
    where: { id: { in: waiting.map((row) => row.id) }, status: MissionStatus.PendingApproval },
    data: { status, updated_at: result.at },
  });
  const lead = waiting.find(row => row.id === id)!;
  if (lead.mission_group_id || (Array.isArray(lead.team_employee_ids) && lead.team_employee_ids[0] === lead.employee_id)) {
    const members = lead.mission_group_id ? waiting : waiting.filter(row => row.created_at.getTime() === lead.created_at.getTime());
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
        status: result.status, current_step: null, completed_at: result.at, version: { increment: 1 },
        decisions: [...decisions, { step: other.current_step, userId: actor.userId, employeeId: actor.employeeId, action, remark: note, at: result.at.toISOString() }],
      },
    });
  }
  return status;
}
