// Match the backend request enums. Const objects support this frontend's erasable-only TypeScript configuration.
export const AssetRequestStatus = {
    PendingEither: 'pending_either',
    PendingBU: 'pending_bu',
    PendingFinance: 'pending_finance',
    Approved: 'approved',
    Purchased: 'purchased',
    Received: 'received',
    InRepair: 'in_repair',
    Completed: 'completed',
    Rejected: 'rejected',
    Cancelled: 'cancelled',
} as const;
export type AssetRequestStatus = (typeof AssetRequestStatus)[keyof typeof AssetRequestStatus];

export const AssetRequestAction = {
    Approve: 'approve',
    Reject: 'reject',
    Cancel: 'cancel',
    MarkPurchased: 'mark_purchased',
    Receive: 'receive',
    StartRepair: 'start_repair',
    CompleteRepair: 'complete_repair',
} as const;
export type AssetRequestAction = (typeof AssetRequestAction)[keyof typeof AssetRequestAction];
