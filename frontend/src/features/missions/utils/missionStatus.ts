import { MISSION_STATUS_LABELS, MissionDisplayStatus, MissionStatus } from "../constants";

/**
 * Maps a stored mission status to what the user sees. Todo / InProgress with an approval is an older approved
 * mission; without one it predates required approval and nobody approves it.
 */
export function missionDisplayStatus(status: MissionStatus | null | undefined, managedByGlobalApproval = false): MissionDisplayStatus {
  switch (status) {
    case MissionStatus.Approved:
    case MissionStatus.Done:
      return MissionDisplayStatus.Approved;
    case MissionStatus.Record:
      return MissionDisplayStatus.Record;
    case MissionStatus.Todo:
    case MissionStatus.InProgress:
      return managedByGlobalApproval ? MissionDisplayStatus.Approved : MissionDisplayStatus.NoApproval;
    case MissionStatus.Voided:
      return MissionDisplayStatus.Voided;
    case MissionStatus.Rejected:
    case MissionStatus.Cancelled:
      return MissionDisplayStatus.Rejected;
    default:
      return MissionDisplayStatus.Pending;
  }
}

/** English label for a stored status; pass it through uiText to translate. */
export function missionStatusLabel(status: MissionStatus | null | undefined, managedByGlobalApproval = false): string {
  return MISSION_STATUS_LABELS[missionDisplayStatus(status, managedByGlobalApproval)];
}
