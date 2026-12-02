import { useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from '@/components/Toast';
import { useBranchScope } from '@/context/BranchContext';
import { useAssetBuScope } from '../shared/assetBuScope';
import { printAssetReport } from './printAssetReport';
import { AssetBusinessUnitSelect } from '../shared/AssetBusinessUnitSelect';
import { useSearchParams } from 'react-router-dom';
import { useUiText } from '@/hooks/useUiText';
import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import { AssetSelect } from '../shared/AssetSelect';
import { formatAssetDate } from '../../assetDates';
import { buildAssignmentRecords } from '../assignments/assignmentRecords';
import type { AssetWorkflowRequest } from '../assignments/workflowTypes';
import type { AssetHistoryEvent, Employee, ITAsset } from '../../types';
import {
    buildAssetReport,
    formatMoney,
    reportFilterOptions,
    WARRANTY_WINDOW_DAYS,
    type AssetReportFilters,
    type ReportBreakdownRow,
} from './assetReport';
import '../../asset-ui.css';

interface Props {
    assets: ITAsset[];
    history: AssetHistoryEvent[];
    employees: Employee[];
    requests: AssetWorkflowRequest[];
    requestsLoading: boolean;
    showRequests: boolean;
    /** Configured category names (Settings), so empty categories can be filtered too. */
    categoryNames?: string[];
}

const SERIES = [
    { key: 'available', label: 'Available', color: 'var(--report-available)' },
    { key: 'assigned', label: 'Assigned', color: 'var(--report-assigned)' },
    { key: 'repair', label: 'Under Repair', color: 'var(--report-repair)' },
] as const;

function todayInCambodia() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh' }).format(new Date());
}

/** Icon colours per summary card; chart colours match (Available blue, Assigned orange, Under Repair green). */
const CARD_ICON_TONES: Record<string, string> = {
    'Total Stock': 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
    Available: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    Assigned: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
    Returned: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
    'Under Repair': 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    'Total Asset Value': 'bg-green-500/10 text-green-600 dark:text-green-400',
    'Warranty Expiring': 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    'Overdue Returns': 'bg-red-500/10 text-red-600 dark:text-red-400',
    'Pending Requests': 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
};

export function AssetReportTabContent({ assets, history, employees, requests, requestsLoading, showRequests, categoryNames = [] }: Props) {
    const $ui = useUiText();
    const reportElement = useRef<HTMLDivElement>(null);
    const actionPending = useRef(false);
    const [exporting, setExporting] = useState(false);
    const [printing, setPrinting] = useState(false);
    const { visibleBranches, targetBranch } = useBranchScope();
    const buScope = useAssetBuScope();
    const businessUnit = buScope?.allBranches ? $ui('All Business Units (BU)')
        : visibleBranches.find((branch) => branch.id === targetBranch)?.name || $ui('Business Unit (BU)');
    const [params, setParams] = useSearchParams();
    const today = todayInCambodia();
    // Filters live in the URL so refresh and shared links keep them.
    const filters: AssetReportFilters = {
        from: params.get('from') ?? `${today.slice(0, 4)}-01-01`,
        to: params.get('to') ?? today,
        location: params.get('location') ?? '',
        category: params.get('category') ?? '',
        // The Department filter was removed from this page; old links with ?department= are ignored.
        department: '',
    };
    const setFilter = (key: keyof AssetReportFilters, value: string) =>
        setParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (value) next.set(key, value);
                else next.delete(key);
                return next;
            },
            { replace: true },
        );
    const resetFilters = () =>
        setParams(
            (current) => {
                const next = new URLSearchParams(current);
                for (const key of ['from', 'to', 'location', 'category', 'department']) next.delete(key);
                return next;
            },
            { replace: true },
        );

    const records = useMemo(() => buildAssignmentRecords(assets, history, employees), [assets, history, employees]);
    const options = useMemo(() => reportFilterOptions(assets, categoryNames), [assets, categoryNames]);
    const report = useMemo(
        () => buildAssetReport(assets, records, requests, filters, today),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [assets, records, requests, filters.from, filters.to, filters.location, filters.category, filters.department, today],
    );
    const { summary } = report;
    const filtered = !!(filters.location || filters.category || params.get('from') || params.get('to'));

    const cards: Array<{ label: string; value: ReactNode; icon: string; caption?: string }> = [
        { label: 'Total Stock', value: summary.stock, icon: 'ri-stack-line', caption: 'Excludes retired' },
        { label: 'Available', value: summary.available, icon: 'ri-archive-line' },
        { label: 'Assigned', value: summary.assigned, icon: 'ri-user-line' },
        { label: 'Returned', value: summary.returned, icon: 'ri-arrow-go-back-line', caption: 'In selected period' },
        { label: 'Under Repair', value: summary.repair, icon: 'ri-tools-line' },
        {
            label: 'Total Asset Value',
            value: <span className="text-lg">{formatMoney(summary.value)}</span>,
            icon: 'ri-money-dollar-circle-line',
            caption: `${$ui('Assigned')}: ${formatMoney(summary.assignedValue)}`,
        },
        { label: 'Warranty Expiring', value: summary.warrantyExpiring, icon: 'ri-shield-check-line', caption: `Next ${WARRANTY_WINDOW_DAYS} days` },
        { label: 'Overdue Returns', value: summary.overdue, icon: 'ri-alarm-warning-line', caption: 'Past return due date' },
        ...(showRequests
            ? [{
                  label: 'Pending Requests',
                  value: requestsLoading ? '—' : summary.pendingRequests,
                  icon: 'ri-file-list-3-line',
                  caption: 'Awaiting approval',
              }]
            : []),
    ];

    const exportExcel = async () => {
        const XLSX = await import('xlsx');
        const book = XLSX.utils.book_new();
        const sheet = (name: string, rows: Record<string, string | number>[]) => {
            if (!rows.length) return;
            const worksheet = XLSX.utils.json_to_sheet(rows);
            worksheet['!freezeRows'] = 1;
            worksheet['!autoFilter'] = true;
            worksheet['!cols'] = Object.keys(rows[0]).map((key) => ({
                wch: Math.min(52, rows.reduce((width, row) => Math.max(width, String(row[key] ?? '').length + 2), Math.max(14, key.length + 2))),
            }));
            XLSX.utils.book_append_sheet(book, worksheet, name);
        };
        sheet('Summary', [
            { Metric: 'Business Unit (BU)', Value: businessUnit },
            { Metric: 'Period', Value: `${formatAssetDate(filters.from)} - ${formatAssetDate(filters.to)}` },
            { Metric: 'Location', Value: filters.location || $ui('All Locations') },
            { Metric: 'Category', Value: filters.category || $ui('All Categories') },
            ...cards.map((card) => ({
                Metric: card.label,
                Value:
                    card.label === 'Total Asset Value'
                        ? formatMoney(summary.value)
                        : typeof card.value === 'number' || typeof card.value === 'string'
                          ? card.value
                          : '',
            })),
            { Metric: 'Assigned Value', Value: formatMoney(summary.assignedValue) },
        ]);
        const breakdownRows = (rows: ReportBreakdownRow[], label: string) =>
            rows.map((row) => ({
                [label]: row.name,
                Total: row.total,
                Available: row.available,
                Assigned: row.assigned,
                'Under Repair': row.repair,
                Value: formatMoney(row.value),
            }));
        sheet('By Category', breakdownRows(report.byCategory, 'Category'));
        sheet('By Location', breakdownRows(report.byLocation, 'Location'));
        sheet('By Condition', report.byCondition.map((row) => ({ Condition: row.name, Count: row.count })));
        sheet('Warranty Expiring', report.warranty.map(({ asset, warrantyTo, daysLeft }) => ({
            'Asset Model': asset.branch_model?.trim() || asset.name,
            'Asset Tag ID': asset.asset_tag,
            'Serial Number': asset.serial_number || '',
            Location: asset.site || '',
            'Warranty To': formatAssetDate(warrantyTo),
            'Days Left': daysLeft,
        })));
        sheet('Overdue Returns', report.overdue.map(({ record, dueDate, daysOverdue }) => ({
            Employee: record.employeeName,
            'Employee Code': record.employeeCode,
            'Asset Model': record.assetName,
            'Asset Tag ID': record.assetTag,
            'Assign Date': formatAssetDate(record.assignedDate),
            'Return Due': formatAssetDate(dueDate),
            'Days Overdue': daysOverdue,
        })));
        XLSX.writeFile(book, `asset_report_${today}.xlsx`);
    };

    const runReportAction = async (action: 'excel' | 'print') => {
        if (actionPending.current) return;
        actionPending.current = true;
        const setBusy = action === 'excel' ? setExporting : setPrinting;
        setBusy(true);
        try {
            if (action === 'excel') await exportExcel();
            else if (reportElement.current) await printAssetReport(reportElement.current, $ui('Asset Report'));
        } catch (error) {
            console.error('Asset report output failed:', error);
            toast($ui('Error'), $ui('Could not export or print the report.'), 'error');
        } finally {
            actionPending.current = false;
            setBusy(false);
        }
    };

    const control = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50';
    const label = 'mb-1 block text-[11px] font-medium text-muted-foreground';

    return (
        <div ref={reportElement} className="asset-report asset-page-enter min-w-0 w-full space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="asset-directory-heading">{$ui('Asset Report')}</h2>
                <div className="asset-report-no-print flex flex-wrap gap-2">
                    <button type="button" onClick={() => void runReportAction('excel')}
                        disabled={exporting || printing || (showRequests && requestsLoading)}
                        aria-busy={exporting} className={`${control} !h-10 !gap-2 !px-4 focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed`}>
                        <i className={exporting ? 'ri-loader-4-line animate-spin' : 'ri-file-excel-2-line text-emerald-600'} aria-hidden="true" />
                        {$ui('Export Excel')}
                    </button>
                    <button type="button" onClick={() => void runReportAction('print')}
                        disabled={exporting || printing || (showRequests && requestsLoading)}
                        aria-busy={printing} className={`${control} !h-10 !gap-2 !px-4 focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed`}>
                        <i className={printing ? 'ri-loader-4-line animate-spin' : 'ri-printer-line text-blue-600'} aria-hidden="true" />
                        {$ui('Print / PDF')}
                    </button>
                </div>
            </div>

            <p className="asset-report-print-context hidden text-xs text-muted-foreground">
                {$ui('Business Unit (BU)')}: {businessUnit} · {$ui('Location')}: {filters.location || $ui('All Locations')} · {$ui('Category')}: {filters.category || $ui('All Categories')}
            </p>

            {/* Filters: one row above the content. */}
            <section className="asset-directory asset-report-no-print" aria-label={$ui('Report filters')}>
                <div className="flex flex-wrap items-end gap-3 p-4 [&>div:not(:last-child)]:min-w-[140px] [&>div:not(:last-child)]:flex-1">
                    <AssetBusinessUnitSelect className="w-full" labelClassName={label} />
                    <div>
                        <label htmlFor="report-from" className={label}>{$ui('From')}</label>
                        <DatePickerDMY id="report-from" value={filters.from} max={filters.to || undefined} onChange={(value) => setFilter('from', value)} />
                    </div>
                    <div>
                        <label htmlFor="report-to" className={label}>{$ui('To')}</label>
                        <DatePickerDMY id="report-to" value={filters.to} min={filters.from || undefined} onChange={(value) => setFilter('to', value)} />
                    </div>
                    {([
                        ['location', 'Location', options.locations, 'All Locations'],
                        ['category', 'Category', options.categories, 'All Categories'],
                    ] as const).map(([key, text, values, all]) => (
                        <div key={key}>
                            <label htmlFor={`report-${key}`} className={label}>{$ui(text)}</label>
                            <AssetSelect
                                id={`report-${key}`}
                                value={filters[key]}
                                onChange={(event) => setFilter(key, event.target.value)}
                                className="w-full rounded-lg border border-input bg-white px-3 py-2 text-sm"
                            >
                                <option value="">{$ui(all)}</option>
                                {values.map((value) => (
                                    <option key={value} value={value}>{value}</option>
                                ))}
                            </AssetSelect>
                        </div>
                    ))}
                    <div className="ml-auto flex shrink-0 justify-end">
                        <button type="button" onClick={resetFilters} disabled={!filtered}
                            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-input bg-card px-4 text-sm font-medium text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-card">
                            <i className="ri-refresh-line" aria-hidden="true" />
                            {$ui('Reset')}
                        </button>
                    </div>
                </div>
            </section>
            <p className="text-xs text-muted-foreground">
                {$ui('Period')}: {formatAssetDate(filters.from)} – {formatAssetDate(filters.to)} ·{' '}
                {$ui('Stock, value and condition are as of today; Returned counts the selected period.')}
            </p>

            <dl className="asset-overview asset-report-summary">
                {cards.map((card) => (
                    <div key={card.label} className="asset-overview-item">
                        <dt>
                            <span>{$ui(card.label)}</span>
                            <span
                                aria-hidden="true"
                                className={`inline-grid size-8 shrink-0 place-items-center rounded-lg text-base ${CARD_ICON_TONES[card.label] ?? 'bg-muted text-muted-foreground'}`}
                            >
                                <i className={card.icon} />
                            </span>
                        </dt>
                        <dd>
                            {typeof card.value === 'number' ? card.value.toLocaleString() : card.value}
                            {card.caption && <span className="asset-overview-caption">{$ui(card.caption)}</span>}
                        </dd>
                    </div>
                ))}
            </dl>

            <div className="grid gap-4 xl:grid-cols-2">
                <ReportPanel title="By Category">
                    <StackedBars rows={report.byCategory} />
                    <BreakdownTable rows={report.byCategory} nameLabel="Category" />
                </ReportPanel>
                <ReportPanel title="By Location">
                    <StackedBars rows={report.byLocation} />
                    <BreakdownTable rows={report.byLocation} nameLabel="Location" />
                </ReportPanel>
            </div>

            <ReportPanel title="By Condition">
                <ConditionBars rows={report.byCondition} total={summary.stock} />
            </ReportPanel>
        </div>
    );
}

function ReportPanel({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
    const $ui = useUiText();
    return (
        <section className="asset-directory" aria-label={$ui(title)}>
            <h3 className="asset-directory-title flex items-center gap-2">
                {$ui(title)}
                {count !== undefined && (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{count}</span>
                )}
            </h3>
            <div className="space-y-4 p-4 sm:p-5">{children}</div>
        </section>
    );
}

/** Horizontal stacked bars: Available / Assigned / Under Repair per row, with legend and per-segment tooltip. */
function StackedBars({ rows }: { rows: ReportBreakdownRow[] }) {
    const $ui = useUiText();
    const [hover, setHover] = useState<{ row: string; series: string; value: number; x: number; y: number } | null>(null);
    const top = rows.slice(0, 8);
    const max = Math.max(1, ...top.map((row) => row.total));
    if (!top.length) return <p className="text-sm text-muted-foreground">{$ui('No records found')}</p>;
    return (
        <div className="relative">
            <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label={$ui('Legend')}>
                {SERIES.map((series) => (
                    <li key={series.key} className="inline-flex items-center gap-1.5">
                        <span className="size-2.5 rounded-sm" style={{ background: series.color }} aria-hidden="true" />
                        {$ui(series.label)}
                    </li>
                ))}
            </ul>
            <div className="space-y-2.5" role="img" aria-label={$ui('Asset status by group; values are listed in the table below.')}>
                {top.map((row) => (
                    <div key={row.name} className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_2.5rem] items-center gap-3 text-xs">
                        <span className="truncate text-foreground" title={row.name}>{row.name}</span>
                        <div className="flex h-3.5 gap-[2px]" style={{ width: `${(row.total / max) * 100}%` }}>
                            {SERIES.filter((series) => row[series.key] > 0).map((series, index, visible) => (
                                <div
                                    key={series.key}
                                    className={`h-full ${index === visible.length - 1 ? 'rounded-r' : ''}`}
                                    style={{ flexGrow: row[series.key], background: series.color, minWidth: 3 }}
                                    onMouseMove={(event) => {
                                        const box = event.currentTarget.closest('.relative')!.getBoundingClientRect();
                                        setHover({ row: row.name, series: series.label, value: row[series.key], x: event.clientX - box.left, y: event.clientY - box.top });
                                    }}
                                    onMouseLeave={() => setHover(null)}
                                />
                            ))}
                        </div>
                        <span className="text-right tabular-nums text-muted-foreground">{row.total}</span>
                    </div>
                ))}
            </div>
            {rows.length > top.length && (
                <p className="mt-2 text-[11px] text-muted-foreground">{$ui('Showing top {{value0}}; all rows are in the table.', { value0: top.length })}</p>
            )}
            {hover && (
                <div
                    className="pointer-events-none absolute z-10 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
                    style={{ left: hover.x + 12, top: hover.y + 12 }}
                >
                    <p className="font-medium">{hover.row}</p>
                    <p className="text-muted-foreground">{$ui(hover.series)}: <span className="font-medium text-foreground">{hover.value}</span></p>
                </div>
            )}
        </div>
    );
}

function BreakdownTable({ rows, nameLabel }: { rows: ReportBreakdownRow[]; nameLabel: string }) {
    const $ui = useUiText();
    if (!rows.length) return null;
    return (
        <div className="asset-directory-scroll">
            <table className="w-full text-left text-xs">
                <thead>
                    <tr className="border-b border-border text-muted-foreground">
                        {[nameLabel, 'Total', 'Available', 'Assigned', 'Under Repair', 'Value'].map((head, index) => (
                            <th key={head} className={`px-2 py-2 font-medium ${index > 0 ? 'text-right' : ''}`}>{$ui(head)}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={row.name} className="border-b border-border last:border-b-0">
                            <td className="px-2 py-2 font-medium">{row.name}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{row.total}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{row.available}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{row.assigned}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{row.repair}</td>
                            <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{formatMoney(row.value)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** Single-series bars (one hue), labelled with count and share. */
function ConditionBars({ rows, total }: { rows: Array<{ name: string; count: number }>; total: number }) {
    const $ui = useUiText();
    if (!rows.length) return <p className="text-sm text-muted-foreground">{$ui('No records found')}</p>;
    const max = Math.max(1, ...rows.map((row) => row.count));
    return (
        <div className="grid gap-2.5 sm:grid-cols-2">
            {rows.map((row) => (
                <div key={row.name} className="grid grid-cols-[minmax(0,6rem)_minmax(0,1fr)_4.5rem] items-center gap-3 text-xs" title={`${row.name}: ${row.count}`}>
                    <span className="truncate">{$ui(row.name)}</span>
                    <div className="h-3 rounded-r" style={{ width: `${(row.count / max) * 100}%`, background: 'var(--report-available)', minWidth: 3 }} />
                    <span className="text-right tabular-nums text-muted-foreground">
                        {row.count} · {total ? Math.round((row.count / total) * 100) : 0}%
                    </span>
                </div>
            ))}
        </div>
    );
}
