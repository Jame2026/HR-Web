import type { ITAsset } from './types';
import { assetStatusConfig, matchesAssetStatus } from './assetStatuses';

export type AssetSortField = 'name' | 'condition' | 'status';
export type AssetSort = { field: AssetSortField; asc: boolean } | null;

const sortValue = (asset: ITAsset, field: AssetSortField) =>
    field === 'name' ? asset.branch_model?.trim() || asset.name
        : field === 'condition' ? asset.condition || ''
        : assetStatusConfig(asset).label;

/** Register order shared by the table, card view and export; null keeps the loaded order. */
export function sortInventory(assets: ITAsset[], sort: AssetSort) {
    if (!sort) return assets;
    return [...assets].sort((a, b) => {
        const cmp = sortValue(a, sort.field).localeCompare(sortValue(b, sort.field), undefined, { numeric: true, sensitivity: 'base' });
        return sort.asc ? cmp : -cmp;
    });
}

export const ALL_ASSET_DATES = 'All Recorded Dates';
const isoDay = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function assetDateRanges(now = new Date()) {
    const year = now.getFullYear();
    return [
        ALL_ASSET_DATES,
        `01/01/${year} - 31/12/${year}`,
        `01/01/${year - 1} - 31/12/${year - 1}`,
        'Last 30 Days',
        'Last 90 Days',
    ];
}

/** Shared bounds for the date dropdown and inclusive purchase-date filtering. */
export function assetDateRangeBounds(range: string, now = new Date()) {
    let from = '',
        to = '';
    const days = range === 'Last 30 Days' ? 30 : range === 'Last 90 Days' ? 90 : 0;
    if (days) {
        const start = new Date(now);
        start.setDate(start.getDate() - days + 1);
        from = isoDay(start);
        to = isoDay(now);
    } else {
        const match = range.match(/^(\d{2})\/(\d{2})\/(\d{4}) - (\d{2})\/(\d{2})\/(\d{4})$/);
        if (match) {
            from = `${match[3]}-${match[2]}-${match[1]}`;
            to = `${match[6]}-${match[5]}-${match[4]}`;
        }
    }
    return { from, to };
}

export function filterInventory(
    assets: ITAsset[],
    filters: {
        search: string;
        type: string;
        status: string;
        condition: string;
        branch: string;
        range: string;
    },
    now = new Date(),
) {
    const { from, to } = assetDateRangeBounds(filters.range, now);
    const query = filters.search.trim().toLowerCase();
    return assets.filter((asset) => {
        if (filters.type !== 'all' && (asset.category || asset.type) !== filters.type) return false;
        if (filters.status !== 'all' && !matchesAssetStatus(asset, filters.status)) return false;
        if (filters.condition !== 'all' && asset.condition !== filters.condition) return false;
        if (filters.branch !== 'all' && asset.branch_id !== filters.branch) return false;
        const date = asset.purchase_date?.slice(0, 10);
        if (from && (!date || date < from || date > to)) return false;
        return (
            !query ||
            [
                asset.branch_model,
                asset.name,
                asset.asset_tag,
                asset.type,
                asset.category,
                asset.serial_number,
                `${asset.employees?.last_name || ''} ${asset.employees?.first_name || ''}`,
                asset.employees?.display_name,
                asset.branches?.name,
            ].some((value) => value?.toLowerCase().includes(query))
        );
    });
}

export function selectedVisibleAssets(assets: ITAsset[], selectedIds: string[]) {
    return assets.filter((asset) => selectedIds.includes(asset.id));
}
