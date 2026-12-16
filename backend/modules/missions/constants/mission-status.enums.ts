/**
 * Mission statuses as stored in missions.status and returned unchanged by the API.
 * New missions start as PendingApproval; the approval flow sets Approved or Rejected (Void also records Rejected).
 */
export enum MissionStatus {
    PendingApproval = 'pending_approval',
    Approved = 'approved',
    /** Created by a super admin with "Create New Mission": recorded directly, no approval flow (like Time Request). */
    Record = 'record',
    Rejected = 'rejected',
    /** No longer written: Void now records Rejected. Older rows may still have it. */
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
