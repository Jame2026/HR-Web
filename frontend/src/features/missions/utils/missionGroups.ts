import type { MissionRecord } from "../types";

/** One row per employee, sharing the main employee's approval for new submissions. */
export interface MissionGroup {
  /** Stable UUID for new groups, or the first record ID for legacy groups. */
  id: string;
  /** The selected main employee’s record when available. */
  lead: MissionRecord;
  /** Every employee's record in this mission, oldest first. */
  members: MissionRecord[];
}

/** Legacy rows have no group ID and may have different save times. */
const SAME_SAVE_WINDOW_MS = 2 * 60 * 1000;

/** Fields every record of one save shares; the team list holds all employees of the mission. */
function saveSignature(mission: MissionRecord): string {
  const team = [...(mission.team_employee_ids ?? [])].sort().join(",");
  return [
    mission.assigned_by ?? "", mission.title ?? "", mission.mission_type ?? "", mission.mission_for ?? "",
    mission.from_date ?? "", mission.to_date ?? "", mission.from_time ?? "", mission.to_time ?? "", team,
  ].join("|");
}

const createdAt = (mission: MissionRecord) => new Date(mission.created_at || 0).getTime();

/**
 * Groups records saved together for several employees. A mission for one employee is a group of one.
 * Keeps the order of the first record of each group as it appears in `missions`.
 */
export function groupMissions(missions: readonly MissionRecord[]): MissionGroup[] {
  const groups: MissionGroup[] = [];
  const byId = new Map<string, MissionGroup>();
  const open = new Map<string, MissionGroup[]>();
  for (const mission of missions) {
    const id = mission.mission_group_id;
    if (id) {
      const group = byId.get(id);
      if (group) {
        group.members.push(mission);
        if (mission.assigned_to === mission.team_employee_ids?.[0]) group.lead = mission;
      } else {
        const created = { id, lead: mission, members: [mission] };
        byId.set(id, created);
        groups.push(created);
      }
      continue;
    }
    const signature = saveSignature(mission);
    const teamSize = mission.team_employee_ids?.length ?? 0;
    const candidates = teamSize > 1 ? open.get(signature) ?? [] : [];
    const group = candidates.find((candidate) =>
      Math.abs(createdAt(candidate.lead) - createdAt(mission)) <= SAME_SAVE_WINDOW_MS
      && !candidate.members.some((member) => member.assigned_to === mission.assigned_to));
    if (group) {
      group.members.push(mission);
      if (mission.assigned_to === mission.team_employee_ids?.[0]) group.lead = mission;
      continue;
    }
    const created: MissionGroup = { id: mission.id, lead: mission, members: [mission] };
    groups.push(created);
    if (teamSize > 1) open.set(signature, [...candidates, created]);
  }
  for (const group of groups) group.members.sort((first, second) => createdAt(first) - createdAt(second));
  return groups;
}

/** The group that holds the record `missionId`, or null. */
export function findMissionGroup(missions: readonly MissionRecord[], missionId: string): MissionGroup | null {
  return groupMissions(missions).find((group) => group.members.some((member) => member.id === missionId)) ?? null;
}
