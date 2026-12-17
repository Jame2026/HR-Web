/**
 * Values are persisted in request JSON and returned unchanged by the API.
 */
export enum AssetRequestStatus {
    PendingApproval = 'pending_approval',
    PendingBU = 'pending_bu',
    PendingFinance = 'pending_finance',
    PendingEither = 'pending_either',
    Approved = 'approved',
    Purchased = 'purchased',
    Received = 'received',
    InRepair = 'in_repair',
    Completed = 'completed',
    Rejected = 'rejected',
    Cancelled = 'cancelled',
}

/**
 * User actions, separate from statuses and audit-history event names.
 */
export enum AssetRequestAction {
    Approve = 'approve',
    Reject = 'reject',
    Cancel = 'cancel',
    MarkPurchased = 'mark_purchased',
    Receive = 'receive',
    StartRepair = 'start_repair',
    CompleteRepair = 'complete_repair',
}
