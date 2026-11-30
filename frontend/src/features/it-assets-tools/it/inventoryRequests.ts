import { AssetRequestStatus } from './assetRequestEnums';
import type { ITAsset } from './types';
import type { AssetWorkflowRequest } from './components/assignments/workflowTypes';
import { ALL_ASSET_DATES } from './inventoryFilters';

// Requests are display rows only. They must never become selectable inventory or count as stock.
export function pendingInventoryPurchases(
    rows: AssetWorkflowRequest[],
    filters: {
        search: string;
        type: string;
        status: string;
        condition: string;
        branch: string;
        range: string;
    },
) {
    if (filters.status !== 'all' || filters.condition !== 'all' || filters.range !== ALL_ASSET_DATES) return [];
    const query = filters.search.trim().toLowerCase();
    const pendingStatuses: readonly AssetRequestStatus[] = [
        AssetRequestStatus.PendingEither,
        AssetRequestStatus.PendingBU,
        AssetRequestStatus.PendingFinance,
        AssetRequestStatus.Approved,
        AssetRequestStatus.Purchased,
    ];
    return rows.filter(
        (row) =>
            row.kind === 'purchase' &&
            pendingStatuses.includes(row.status) &&
            (filters.branch === 'all' || row.branch_id === filters.branch) &&
            (filters.type === 'all' || row.category_name === filters.type) &&
            (!query ||
                [
                    row.asset_name,
                    row.category_name,
                    row.reason,
                    row.specifications,
                    row.requested_for,
                    row.vendor_supplier,
                    row.created_by_name,
                ].some((value) => value?.toLowerCase().includes(query))),
    );
}

export function inventoryRequestForAsset(asset: ITAsset, rows: AssetWorkflowRequest[]) {
    return rows
        .filter((row) => row.asset_id === asset.id || row.inventory_ids?.includes(asset.id))
        .sort((a, b) => (b.history?.at(-1)?.at || '').localeCompare(a.history?.at(-1)?.at || ''))[0];
}
