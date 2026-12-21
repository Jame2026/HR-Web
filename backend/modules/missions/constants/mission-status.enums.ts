
export enum MissionStatus {
    PendingApproval = 'pending_approval',
    Approved = 'approved',
    Record = 'record',
    Rejected = 'rejected',
    Voided = 'voided',
    Cancelled = 'cancelled',
    Todo = 'todo',
    InProgress = 'in_progress',
    Done = 'done',
}

export const LEGACY_UNAPPROVED_MISSION_STATUSES: readonly string[] = [MissionStatus.Todo, MissionStatus.InProgress];
