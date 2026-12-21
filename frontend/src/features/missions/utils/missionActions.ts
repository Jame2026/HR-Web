import { MissionStatus } from "../constants";
import type { MissionRecord } from "../types";
import type { MissionDecision } from "../components/table/MissionDecisionDialog";

/** Approve and reject: an approver of the waiting step (the list sends a decision version only to them). */
export const canDecideMission = (mission: MissionRecord) =>
  mission.status === MissionStatus.PendingApproval && mission.approval_decision_version !== undefined;

/** Reviewers can void pending missions. Managers can void completed or recorded missions. */
export function canVoidMission(mission: MissionRecord): boolean {
  if (mission.status === MissionStatus.PendingApproval) return canDecideMission(mission);
  return mission.can_manage_mission === true && mission.status !== MissionStatus.Voided && mission.status !== MissionStatus.Rejected && mission.status !== MissionStatus.Cancelled;
}

/** The records of a mission an action applies to; Delete applies to every employee. */
export function missionsForAction(missions: readonly MissionRecord[], action: MissionDecision): MissionRecord[] {
  if (action === "delete") return missions.every(m => m.can_manage_mission) ? [...missions] : [];
  return missions.filter(action === "void" ? canVoidMission : canDecideMission);
}
