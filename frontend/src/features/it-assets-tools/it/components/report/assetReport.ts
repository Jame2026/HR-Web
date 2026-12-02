import type { ITAsset } from '../../types';
import { AssetRequestStatus } from '../../assetRequestEnums';
import type { AssignmentRecord } from '../assignments/assignmentRecords';
import type { AssetWorkflowRequest } from '../assignments/workflowTypes';

export interface AssetReportFilters {
    from: string;
    to: string;
    location: string;
    category: string;
    department: string;
}

export interface ReportBreakdownRow {
    name: string;
    total: number;
    available: number;
    assigned: number;
    repair: number;
    value: CurrencyTotals;
}

/** Amounts per currency (USD, KHR, …); never summed across currencies. */
export type CurrencyTotals = Record<string, number>;

export interface WarrantyRow {
    asset: ITAsset;
    warrantyTo: string;
    daysLeft: number;
}

export interface OverdueRow {
    record: AssignmentRecord;
    dueDate: string;
    daysOverdue: number;
}

export interface AssetReport {
    /** Assets matching the filters (including retired ones), for the full asset list in exports. */
    assets: ITAsset[];
    summary: {
        stock: number;
        available: number;
        assigned: number;
        returned: number;
        repair: number;
        value: CurrencyTotals;
        assignedValue: CurrencyTotals;
        warrantyExpiring: number;
        overdue: number;
        pendingRequests: number;
    };
    byCategory: ReportBreakdownRow[];
    byLocation: ReportBreakdownRow[];
    byCondition: Array<{ name: string; count: number }>;
    warranty: WarrantyRow[];
    overdue: OverdueRow[];
}

export const WARRANTY_WINDOW_DAYS = 90;
const PENDING: string[] = [AssetRequestStatus.PendingEither, AssetRequestStatus.PendingBU, AssetRequestStatus.PendingFinance];
const UNSET = 'Not set';

const day = (value?: string | null) => (value && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : '');
const daysBetween = (from: string, to: string) =>
    Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const addDays = (value: string, days: number) => {
    const date = new Date(`${value}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
};

function addMoney(totals: CurrencyTotals, asset: ITAsset) {
    if (asset.price == null || !Number.isFinite(Number(asset.price))) return;
    const currency = asset.price_currency || 'USD';
    totals[currency] = (totals[currency] ?? 0) + Number(asset.price);
}

export function matchesFilters(asset: ITAsset, filters: AssetReportFilters) {
    return (
        (!filters.location || (asset.site || UNSET) === filters.location) &&
        (!filters.category || (asset.category || UNSET) === filters.category) &&
        (!filters.department || (asset.employees?.department || UNSET) === filters.department)
    );
}

function breakdown(assets: ITAsset[], key: (asset: ITAsset) => string): ReportBreakdownRow[] {
    const rows = new Map<string, ReportBreakdownRow>();
    for (const asset of assets) {
        const name = key(asset) || UNSET;
        const row = rows.get(name) ?? { name, total: 0, available: 0, assigned: 0, repair: 0, value: {} };
        row.total++;
        if (asset.status === 'inventory') row.available++;
        else if (asset.status === 'active') row.assigned++;
        else if (asset.status === 'maintenance') row.repair++;
        addMoney(row.value, asset);
        rows.set(name, row);
    }
    return [...rows.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

/**
 * Builds the first-version asset report from data the asset pages already load.
 * Stock figures are "as of today"; only Returned uses the date range.
 */
export function buildAssetReport(
    assets: ITAsset[],
    records: AssignmentRecord[],
    requests: AssetWorkflowRequest[],
    filters: AssetReportFilters,
    today: string,
): AssetReport {
    const inScope = assets.filter((asset) => matchesFilters(asset, filters));
    const stock = inScope.filter((asset) => asset.status !== 'retired');
    const assetIds = new Set(inScope.map((asset) => asset.id));
    const value: CurrencyTotals = {};
    const assignedValue: CurrencyTotals = {};
    for (const asset of stock) {
        addMoney(value, asset);
        if (asset.status === 'active') addMoney(assignedValue, asset);
    }

    const warrantyLimit = addDays(today, WARRANTY_WINDOW_DAYS);
    const warranty = stock
        .map((asset) => ({ asset, warrantyTo: day(asset.warranty_to) }))
        .filter(({ warrantyTo }) => warrantyTo && warrantyTo >= today && warrantyTo <= warrantyLimit)
        .map(({ asset, warrantyTo }) => ({ asset, warrantyTo, daysLeft: daysBetween(today, warrantyTo) }))
        .sort((a, b) => a.daysLeft - b.daysLeft);

    // Records without a matching current asset (deleted or other BU) only count when no asset filter is applied.
    const recordInScope = (record: AssignmentRecord) =>
        assetIds.has(record.assetId) || (!filters.location && !filters.category && !filters.department);
    const overdue = records
        .filter((record) => record.kind === 'Assigned' && record.status === 'Assigned' && record.toDateNever === false)
        .filter(recordInScope)
        .map((record) => ({ record, dueDate: day(record.toDate) }))
        .filter(({ dueDate }) => dueDate && dueDate < today)
        .map(({ record, dueDate }) => ({ record, dueDate, daysOverdue: daysBetween(dueDate, today) }))
        .sort((a, b) => b.daysOverdue - a.daysOverdue);

    const returned = records.filter(
        (record) =>
            record.kind === 'Returned' &&
            recordInScope(record) &&
            !!record.date &&
            (!filters.from || record.date >= filters.from) &&
            (!filters.to || record.date <= filters.to),
    ).length;

    const conditions = new Map<string, number>();
    for (const asset of stock) conditions.set(asset.condition || UNSET, (conditions.get(asset.condition || UNSET) ?? 0) + 1);

    return {
        assets: inScope,
        summary: {
            stock: stock.length,
            available: stock.filter((asset) => asset.status === 'inventory').length,
            assigned: stock.filter((asset) => asset.status === 'active').length,
            returned,
            repair: stock.filter((asset) => asset.status === 'maintenance').length,
            value,
            assignedValue,
            warrantyExpiring: warranty.length,
            overdue: overdue.length,
            pendingRequests: requests.filter((request) => PENDING.includes(request.status)).length,
        },
        byCategory: breakdown(stock, (asset) => asset.category || ''),
        byLocation: breakdown(stock, (asset) => asset.site || ''),
        byCondition: [...conditions].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
        warranty,
        overdue,
    };
}

/**
 * Distinct filter options, taken from all assets so options do not vanish while filtering.
 * Categories also include every configured category, even ones with no assets yet.
 */
export function reportFilterOptions(assets: ITAsset[], configuredCategories: string[] = []) {
    const distinct = (pick: (asset: ITAsset) => string | null | undefined) =>
        [...new Set(assets.map((asset) => pick(asset) || UNSET))].sort((a, b) => a.localeCompare(b));
    return {
        locations: distinct((asset) => asset.site),
        categories: [...new Set([
            ...distinct((asset) => asset.category),
            ...configuredCategories.map((name) => name.trim()).filter(Boolean),
        ])].sort((a, b) => a.localeCompare(b)),
        departments: [...new Set(assets.flatMap((asset) => (asset.employees?.department ? [asset.employees.department] : [])))].sort(),
    };
}

export function formatMoney(totals: CurrencyTotals) {
    const entries = Object.entries(totals);
    if (!entries.length) return '—';
    return entries
        .sort(([a], [b]) => (a === 'USD' ? -1 : b === 'USD' ? 1 : a.localeCompare(b)))
        .map(([currency, amount]) => `${currency} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
        .join(' · ');
}
