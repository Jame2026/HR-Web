/**
 * Mission statuses as stored in missions.status and returned unchanged by the API.
 * New missions start as PendingApproval; the approval flow sets Approved, Rejected or Cancelled.
 */
export enum MissionStatus {
    PendingApproval = 'pending_approval',
    Approved = 'approved',
    Rejected = 'rejected',
    Cancelled = 'cancelled',
    /** Saved before every mission needed approval; still found on older rows. */
    Todo = 'todo',
    /** Saved before every mission needed approval; still found on older rows. */
    InProgress = 'in_progress',
    /** Saved before every mission needed approval; still found on older rows. */
    Done = 'done',
}

/** Statuses of missions saved before approval was required, which have no approval record. */
export const LEGACY_UNAPPROVED_MISSION_STATUSES: readonly string[] = [MissionStatus.Todo, MissionStatus.InProgress];
