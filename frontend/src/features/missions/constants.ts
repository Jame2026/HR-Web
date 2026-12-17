export const MISSION_FILTER_LABELS: Record<string, string> = {
  all: "All Missions",
  daily: "Daily",
  hourly: "Hourly",
  half_day: "Half Day",
};

/**
 * Mission statuses as the API stores and returns them; same values as the backend MissionStatus enum.
 * New missions start as PendingApproval; the approval flow sets Approved or Rejected (Void also records Rejected).
 */
export const MissionStatus = {
  PendingApproval: "pending_approval",
  Approved: "approved",
  /** Created by a super admin with "Create New Mission": recorded directly, no approval flow. */
  Record: "record",
  Rejected: "rejected",
  /** No longer written: Void now records Rejected. Older rows may still have it; shown as Rejected. */
  Cancelled: "cancelled",
  /** Saved before every mission needed approval; still found on older rows. */
  Todo: "todo",
  /** Saved before every mission needed approval; still found on older rows. */
  InProgress: "in_progress",
  /** Saved before every mission needed approval; still found on older rows. */
  Done: "done",
} as const;
export type MissionStatus = (typeof MissionStatus)[keyof typeof MissionStatus];

/** What the user sees: the Status filter, table badge, detail page and export all use these. */
export const MissionDisplayStatus = {
  Pending: "pending",
  Approved: "approved",
  /** Recorded directly by a super admin, like a Time Request "Record". */
  Record: "record",
  Rejected: "rejected",
  /** Saved before every mission needed approval and never sent through a flow. */
  NoApproval: "no_approval",
} as const;
export type MissionDisplayStatus = (typeof MissionDisplayStatus)[keyof typeof MissionDisplayStatus];

export const MISSION_STATUS_LABELS: Record<MissionDisplayStatus, string> = {
  [MissionDisplayStatus.Approved]: "Approved",
  [MissionDisplayStatus.Record]: "Record",
  [MissionDisplayStatus.Pending]: "Pending",
  [MissionDisplayStatus.Rejected]: "Rejected",
  [MissionDisplayStatus.NoApproval]: "No Approval",
};
