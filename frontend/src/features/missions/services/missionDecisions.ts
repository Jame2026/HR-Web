import { uiText as appUiText } from "@/i18n/ui-text";
import { toast } from "@/components/Toast";
import { approvalApi } from "@/features/system-admin-audit/approval-flows/api";
import type { MissionRecord } from "../types";
import type { MissionDecision } from "../components/table/MissionDecisionDialog";
import { missionsForAction } from "../utils/missionActions";
import { MissionStatus } from "../constants";
import { deleteMission, voidMission } from "./missionService";

/** Runs one action on one employee's record; returns the approval status for approve and reject. */
async function applyMissionDecision(mission: MissionRecord, action: MissionDecision, remark: string) {
  if (action === "delete") return deleteMission(mission.id, remark);
  if (action === "void") return voidMission(mission.id, remark);
  if (!mission.approval_instance_id || mission.approval_decision_version === undefined) {
    throw new Error(appUiText("The approval changed. Refresh and try again."));
  }
  const { status } = await approvalApi.submitDecision(mission.approval_instance_id, action, remark, mission.approval_decision_version);
  return status;
}

/**
 * Approve, reject, void or delete, as Time Request does. For a mission with several employees the action runs on
 * each employee's record it is allowed on (approve and reject on the ones waiting on you). Void records a rejection
 * with its reason (missions have no Cancelled status). Shows the result; throws, keeping the dialog open, only when
 * nothing was changed. The caller reloads its data afterwards either way.
 */
export async function runMissionDecision(missions: MissionRecord[], action: MissionDecision, remark: string) {
  const allowed = missionsForAction(missions, action);
  // Any employee's approver decides the whole mission, so approve and reject are sent once; the server applies
  // the result to every employee still waiting.
  const decidesAll = action === "approve" || action === "reject";
  const targets = decidesAll ? allowed.slice(0, 1) : allowed;
  if (targets.length === 0) throw new Error(appUiText("Nothing to update. Refresh and try again."));
  let stepOnly = 0;
  const failures: string[] = [];
  for (const mission of targets) {
    try {
      if ((await applyMissionDecision(mission, action, remark)) === "pending") stepOnly += 1;
    } catch (error) {
      failures.push((error as Error)?.message || appUiText("Unable to update the mission."));
    }
  }
  if (failures.length === targets.length) throw new Error(failures[0]);
  const titles = { approve: "Mission approved", reject: "Mission rejected", void: "Mission voided", delete: "Mission deleted" };
  const title = action === "approve" && stepOnly === targets.length ? "Approval step completed" : titles[action];
  if (failures.length > 0) {
    toast(appUiText(title), appUiText("{{value0}} of {{value1}} employees updated. {{value2}}", {
      value0: targets.length - failures.length, value1: targets.length, value2: failures[0],
    }), "warning");
  } else {
    const updated = decidesAll ? missions.filter((mission) => mission.status === MissionStatus.PendingApproval).length : targets.length;
    toast(appUiText(title), updated > 1 ? appUiText("{{value0}} employees updated.", { value0: updated }) : "", "success");
  }
}
