import {
    AssetRequestAction as Action,
    AssetRequestStatus as Status,
} from '../constants/asset-request.enums.js';

interface RequestState {
    kind?: 'purchase' | 'repair';
    status: Status;
    approval_mode?: 'AND' | 'OR';
    history: Array<{ action: string }>;
}

/**
 * State transitions only; caller permissions are applied separately. Missing transitions are forbidden.
 */
export function assetRequestTransitions(row: RequestState): Partial<Record<Action, Status>> {
    if (row.kind !== 'purchase' && row.kind !== 'repair') return {};
    const mode = row.approval_mode || 'AND';
    switch (row.status) {
        case Status.PendingBU:
            return mode === 'AND'
                ? {
                      [Action.Approve]: Status.PendingFinance,
                      [Action.Reject]: Status.Rejected,
                      [Action.Cancel]: Status.Cancelled,
                  }
                : {};
        case Status.PendingFinance:
            return mode === 'AND'
                ? {
                      [Action.Approve]: Status.Approved,
                      [Action.Reject]: Status.Rejected,
                      [Action.Cancel]: Status.Cancelled,
                  }
                : {};
        case Status.PendingEither:
            return mode === 'OR'
                ? {
                      [Action.Approve]: Status.Approved,
                      [Action.Reject]: row.history.some(
                          (event) => event.action === 'bu_reject' || event.action === 'finance_reject'
                      )
                          ? Status.Rejected
                          : Status.PendingEither,
                      [Action.Cancel]: Status.Cancelled,
                  }
                : {};
        case Status.Approved:
            return {
                [Action.Cancel]: Status.Cancelled,
                ...(row.kind === 'purchase'
                    ? { [Action.MarkPurchased]: Status.Purchased }
                    : { [Action.StartRepair]: Status.InRepair }),
            };
        case Status.Purchased:
            return row.kind === 'purchase' ? { [Action.Receive]: Status.Received } : {};
        case Status.InRepair:
            return row.kind === 'repair' ? { [Action.CompleteRepair]: Status.Completed } : {};
        default:
            return {};
    }
}
