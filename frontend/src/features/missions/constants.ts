export const MISSION_FILTER_LABELS: Record<string, string> = {
  all: "All Missions",
  daily: "Daily",
  hourly: "Hourly",
  half_day: "Half Day",
};

/**
 * Mission statuses as the API stores and returns them; same values as the backend MissionStatus enum.
 * New missions start as PendingApproval; the approval flow sets Approved, Rejected or Cancelled.
 */
export const MissionStatus = {
  PendingApproval: "pending_approval",
  Approved: "approved",
  Rejected: "rejected",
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
  Rejected: "rejected",
  Cancelled: "cancelled",
  /** Saved before every mission needed approval and never sent through a flow. */
  NoApproval: "no_approval",
} as const;
export type MissionDisplayStatus = (typeof MissionDisplayStatus)[keyof typeof MissionDisplayStatus];

export const MISSION_STATUS_LABELS: Record<MissionDisplayStatus, string> = {
  [MissionDisplayStatus.Approved]: "Approved",
  [MissionDisplayStatus.Pending]: "Pending",
  [MissionDisplayStatus.Rejected]: "Rejected",
  [MissionDisplayStatus.Cancelled]: "Cancelled",
  [MissionDisplayStatus.NoApproval]: "No Approval",
};
