import type { ITAsset } from '../../types';
import { AssetRequestStatus } from '../../assetRequestEnums';
import type { AssignmentRecord } from '../assignments/assignmentRecords';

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
const UNSET = 'Not set';

export function matchesFilters(asset: ITAsset, filters: AssetReportFilters) {
    return (
        (!filters.location || (asset.site || UNSET) === filters.location) &&
        (!filters.category || (asset.category || UNSET) === filters.category) &&
        (!filters.department || (asset.employees?.department || UNSET) === filters.department)
    );
}

export function formatMoney(totals: CurrencyTotals) {
    const entries = Object.entries(totals);
    if (!entries.length) return '—';
    return entries
        .sort(([a], [b]) => (a === 'USD' ? -1 : b === 'USD' ? 1 : a.localeCompare(b)))
        .map(([currency, amount]) => `${currency} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
        .join(' · ');
}
