import { ASSET_STATUS_CONFIG } from '../../constants';
import { formatAssetDate } from '../../assetDates';
import type { Branch, ITAsset } from '../../types';
import { personName, type AssignmentRecord } from '../assignments/assignmentRecords';
import { statusLabel, type AssetWorkflowRequest } from '../assignments/workflowTypes';
import { formatMoney, WARRANTY_WINDOW_DAYS, type AssetReport, type AssetReportFilters, type ReportBreakdownRow } from './assetReport';

export type ReportCell = string | number;

export interface ReportTable {
    title: string;
    /** Excel sheet name (31 characters at most). */
    sheet: string;
    columns: string[];
    rows: ReportCell[][];
    /** Columns holding money amounts (Excel shows them as #,##0.00). */
    moneyColumns?: number[];
}

/** Everything the Excel and PDF exports show, built once so both stay the same. */
export interface ReportDocument {
    title: string;
    /** Business unit (company) name, or "All Business Units (BU)". */
    organization: string;
    generatedAt: string;
    period: string;
    labels: { filters: string; summary: string; period: string; generated: string; noRecords: string };
    filters: Array<[label: string, value: string]>;
    cards: Array<{ label: string; value: string; caption?: string }>;
    /** Small tables shown on the summary page / first sheet. */
    overview: ReportTable[];
    /** Full lists: each gets its own sheet and its own PDF section. */
    details: ReportTable[];
}

type Translate = (text: string, values?: Record<string, string | number>) => string;

const text = (value?: string | number | null) => (value == null || value === '' ? '—' : value);

function breakdownTable(t: Translate, title: string, sheet: string, nameLabel: string, rows: ReportBreakdownRow[]): ReportTable {
    return {
        title: t(title),
        sheet,
        columns: [t(nameLabel), t('Total'), t('Available'), t('Assigned'), t('Under Repair'), t('Value')],
        rows: rows.map((row) => [row.name, row.total, row.available, row.assigned, row.repair, formatMoney(row.value)]),
    };
}

export function buildReportDocument({
    t, report, records, requests, filters, organization, branches, showRequests, requestsLoading,
}: {
    t: Translate;
    report: AssetReport;
    records: AssignmentRecord[];
    requests: AssetWorkflowRequest[];
    filters: AssetReportFilters;
    organization: string;
    branches: Branch[];
    showRequests: boolean;
    requestsLoading: boolean;
}): ReportDocument {
    const { summary } = report;
    const branchName = (id?: string | null, fallback?: string | null) =>
        fallback || branches.find((branch) => branch.id === id)?.name || '';
    const assetStatus = (asset: ITAsset) => t(ASSET_STATUS_CONFIG[asset.status]?.label || asset.status);
    const period = `${formatAssetDate(filters.from)} - ${formatAssetDate(filters.to)}`;

    const cards: ReportDocument['cards'] = [
        { label: t('Total Stock'), value: String(summary.stock), caption: t('Excludes retired') },
        { label: t('Available'), value: String(summary.available) },
        { label: t('Assigned'), value: String(summary.assigned) },
        { label: t('Returned'), value: String(summary.returned), caption: t('In selected period') },
        { label: t('Under Repair'), value: String(summary.repair) },
        { label: t('Total Asset Value'), value: formatMoney(summary.value), caption: `${t('Assigned')}: ${formatMoney(summary.assignedValue)}` },
        { label: t('Warranty Expiring'), value: String(summary.warrantyExpiring), caption: t('Next {{value0}} days', { value0: WARRANTY_WINDOW_DAYS }) },
        { label: t('Overdue Returns'), value: String(summary.overdue), caption: t('Past return due date') },
        ...(showRequests
            ? [{ label: t('Pending Requests'), value: requestsLoading ? '—' : String(summary.pendingRequests), caption: t('Awaiting approval') }]
            : []),
    ];

    const assetIds = new Set(report.assets.map((asset) => asset.id));
    const assetFilter = !!(filters.location || filters.category);
    const periodRecords = records
        .filter((record) => (assetIds.has(record.assetId) || !assetFilter) &&
            (!filters.from || record.date >= filters.from) && (!filters.to || record.date <= filters.to))
        .sort((a, b) => b.date.localeCompare(a.date));

    const assets = [...report.assets].sort((a, b) =>
        (a.branch_model?.trim() || a.name).localeCompare(b.branch_model?.trim() || b.name, undefined, { numeric: true }));

    const details: ReportTable[] = [
        {
            title: t('Asset List'),
            sheet: 'Asset List',
            columns: ['No.', 'Asset Model', 'Brand', 'Asset Tag ID', 'Serial Number', 'Category', 'Type', 'Business Unit (BU)',
                'Location', 'Use For', 'Status', 'Condition', 'Current holder', 'Department', 'Purchase Date', 'Asset Cost',
                'Currency', 'Warranty From', 'Warranty To', 'Vendor / Supplier', 'Lifecycle (Years)', 'Specs'].map((label) => t(label)),
            moneyColumns: [15],
            rows: assets.map((asset, index) => [
                index + 1,
                asset.branch_model?.trim() || asset.name,
                text(asset.brand?.trim()),
                text(asset.asset_tag),
                text(asset.serial_number),
                text(asset.category),
                text(asset.type),
                text(branchName(asset.branch_id, asset.branches?.name)),
                text(asset.site),
                text(asset.use_for),
                asset.employee_id ? t('Assigned') : assetStatus(asset),
                text(asset.condition),
                text(asset.employee_id ? personName(asset.employees) : ''),
                text(asset.employees?.department),
                formatAssetDate(asset.purchase_date),
                asset.price == null ? '—' : Number(asset.price),
                asset.price == null ? '—' : asset.price_currency || 'USD',
                formatAssetDate(asset.warranty_from),
                formatAssetDate(asset.warranty_to),
                text(asset.vendor_supplier),
                text(asset.lifecycle_years),
                text(asset.specs),
            ]),
        },
        {
            title: t('Assignment & Return Records'),
            sheet: 'Assignment Records',
            columns: ['No.', 'Type', 'Date', 'Employee', 'Employee Code', 'Department', 'Asset Model', 'Asset Tag ID',
                'Category', 'Location', 'Return Due', 'Condition', 'Status', 'Remark'].map((label) => t(label)),
            rows: periodRecords.map((record, index) => [
                index + 1,
                t(record.kind === 'Assigned' ? 'Assigned' : 'Returned'),
                formatAssetDate(record.date),
                text(record.employeeName),
                text(record.employeeCode),
                text(record.department),
                text(record.assetName),
                text(record.assetTag),
                text(record.category),
                text(record.site),
                record.kind === 'Assigned' ? (record.toDateNever ? t('Never') : formatAssetDate(record.toDate)) : '—',
                text(record.condition),
                t(record.status),
                text(record.remark),
            ]),
        },
        {
            title: t('Warranty Expiring'),
            sheet: 'Warranty Expiring',
            columns: ['No.', 'Asset Model', 'Asset Tag ID', 'Serial Number', 'Business Unit (BU)', 'Location', 'Warranty To', 'Days Left']
                .map((label) => t(label)),
            rows: report.warranty.map(({ asset, warrantyTo, daysLeft }, index) => [
                index + 1,
                asset.branch_model?.trim() || asset.name,
                text(asset.asset_tag),
                text(asset.serial_number),
                text(branchName(asset.branch_id, asset.branches?.name)),
                text(asset.site),
                formatAssetDate(warrantyTo),
                daysLeft,
            ]),
        },
        {
            title: t('Overdue Returns'),
            sheet: 'Overdue Returns',
            columns: ['No.', 'Employee', 'Employee Code', 'Department', 'Asset Model', 'Asset Tag ID', 'Assign Date', 'Return Due', 'Days Overdue']
                .map((label) => t(label)),
            rows: report.overdue.map(({ record, dueDate, daysOverdue }, index) => [
                index + 1,
                text(record.employeeName),
                text(record.employeeCode),
                text(record.department),
                text(record.assetName),
                text(record.assetTag),
                formatAssetDate(record.assignedDate),
                formatAssetDate(dueDate),
                daysOverdue,
            ]),
        },
        ...(showRequests ? [{
            title: t('Asset Requests'),
            sheet: 'Asset Requests',
            columns: ['No.', 'Request', 'Type', 'Category', 'Business Unit (BU)', 'Requested By', 'Quantity', 'Budget', 'Currency',
                'Required Date', 'Status'].map((label) => t(label)),
            moneyColumns: [7],
            rows: requests.map((row, index) => [
                index + 1,
                text(row.asset_name || row.category_name),
                t(row.kind === 'repair' ? 'Repair' : 'Purchase'),
                text(row.category_name),
                text(branchName(row.branch_id)),
                text(row.created_by_name || row.employee_name),
                row.quantity ?? '—',
                row.estimated_cost == null ? '—' : Number(row.estimated_cost),
                row.estimated_cost == null ? '—' : row.currency || 'USD',
                formatAssetDate(row.required_date),
                t(statusLabel(row.status)),
            ]),
        } satisfies ReportTable] : []),
    ];

    return {
        title: t('Asset Report'),
        organization,
        generatedAt: new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Phnom_Penh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
        }).format(new Date()),
        period,
        labels: {
            filters: t('Report Filters'),
            summary: t('Summary'),
            period: t('Period'),
            generated: t('Generated'),
            noRecords: t('No records found'),
        },
        filters: [
            [t('Business Unit (BU)'), organization],
            [t('Period'), period],
            [t('Location'), filters.location || t('All Locations')],
            [t('Category'), filters.category || t('All Categories')],
        ],
        cards,
        overview: [
            breakdownTable(t, 'By Category', 'By Category', 'Category', report.byCategory),
            breakdownTable(t, 'By Location', 'By Location', 'Location', report.byLocation),
            {
                title: t('By Condition'),
                sheet: 'By Condition',
                columns: [t('Condition'), t('Count')],
                rows: report.byCondition.map((row) => [row.name, row.count]),
            },
        ],
        details,
    };
}
