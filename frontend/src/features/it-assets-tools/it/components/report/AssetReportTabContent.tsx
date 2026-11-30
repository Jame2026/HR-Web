import { useMemo, useState, type ReactNode } from 'react';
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
}

const SERIES = [
    { key: 'available', label: 'Available', color: 'var(--report-available)' },
    { key: 'assigned', label: 'Assigned', color: 'var(--report-assigned)' },
    { key: 'repair', label: 'Under Repair', color: 'var(--report-repair)' },
] as const;

function todayInCambodia() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh' }).format(new Date());
}

export function AssetReportTabContent({ assets, history, employees, requests, requestsLoading, showRequests }: Props) {
    const $ui = useUiText();
    const [params, setParams] = useSearchParams();
    const today = todayInCambodia();
    // Filters live in the URL so refresh and shared links keep them.
    const filters: AssetReportFilters = {
        from: params.get('from') ?? `${today.slice(0, 4)}-01-01`,
        to: params.get('to') ?? today,
        location: params.get('location') ?? '',
        category: params.get('category') ?? '',
        department: params.get('department') ?? '',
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
    const openDetail = (tab: string, action: string, detail: string) =>
        setParams((current) => {
            const next = new URLSearchParams();
            const branch = current.get('branchId');
            if (branch) next.set('branchId', branch);
            next.set('tab', tab);
            next.set('action', action);
            next.set('detail', detail);
            return next;
        });

    const records = useMemo(() => buildAssignmentRecords(assets, history, employees), [assets, history, employees]);
    const options = useMemo(() => reportFilterOptions(assets), [assets]);
    const report = useMemo(
        () => buildAssetReport(assets, records, requests, filters, today),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [assets, records, requests, filters.from, filters.to, filters.location, filters.category, filters.department, today],
    );
    const { summary } = report;
    const filtered = !!(filters.location || filters.category || filters.department || params.get('from') || params.get('to'));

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
            if (rows.length) XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), name);
        };
        sheet('Summary', [
            { Metric: 'Period', Value: `${formatAssetDate(filters.from)} - ${formatAssetDate(filters.to)}` },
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

    const control = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50';
    const label = 'mb-1 block text-[11px] font-medium text-muted-foreground';

    return (
        <div className="asset-report asset-page-enter min-w-0 w-full space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="asset-directory-heading">{$ui('Asset Report')}</h2>
                <div className="asset-report-no-print flex flex-wrap gap-2">
                    <button type="button" onClick={() => void exportExcel()} disabled={!assets.length} className={control}>
                        <i className="ri-file-excel-2-line" aria-hidden="true" />
                        {$ui('Export Excel')}
                    </button>
                    <button type="button" onClick={() => window.print()} className={control}>
                        <i className="ri-printer-line" aria-hidden="true" />
                        {$ui('Print / PDF')}
                    </button>
                </div>
            </div>

            {/* Filters: one row above the content. */}
            <section className="asset-directory asset-report-no-print" aria-label={$ui('Report filters')}>
                <div className="grid grid-cols-2 items-end gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6">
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
                        ['department', 'Department', options.departments, 'All Departments'],
                    ] as const).map(([key, text, values, all]) => (
                        <div key={key}>
                            <label htmlFor={`report-${key}`} className={label}>{$ui(text)}</label>
                            <AssetSelect
                                id={`report-${key}`}
                                value={filters[key]}
                                onChange={(event) => setFilter(key, event.target.value)}
                                className="w-full rounded border border-input bg-white px-3 py-2 text-sm"
                            >
                                <option value="">{$ui(all)}</option>
                                {values.map((value) => (
                                    <option key={value} value={value}>{value}</option>
                                ))}
                            </AssetSelect>
                        </div>
                    ))}
                    <div>
                        <button type="button" onClick={resetFilters} disabled={!filtered} className={`${control} w-full justify-center`}>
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
                            <i className={card.icon} aria-hidden="true" />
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

            <ReportPanel title={`${$ui('Warranty Expiring')} (${$ui('next {{value0}} days', { value0: WARRANTY_WINDOW_DAYS })})`} count={report.warranty.length}>
                <ReportTable
                    empty="No warranties expire in this window"
                    head={['Asset Model', 'Asset Tag ID', 'Serial Number', 'Location', 'Warranty To', 'Days Left']}
                    rows={report.warranty.map(({ asset, warrantyTo, daysLeft }) => ({
                        key: asset.id,
                        onOpen: () => openDetail('assets', 'register', `asset:${asset.id}`),
                        cells: [
                            asset.branch_model?.trim() || asset.name,
                            asset.asset_tag,
                            asset.serial_number || '—',
                            asset.site || '—',
                            formatAssetDate(warrantyTo),
                            <DaysBadge key="d" days={daysLeft} tone={daysLeft <= 30 ? 'danger' : 'warning'} suffix="left" />,
                        ],
                    }))}
                />
            </ReportPanel>

            <ReportPanel title="Overdue Returns" count={report.overdue.length}>
                <ReportTable
                    empty="No overdue returns"
                    head={['Employee Name', 'Asset Model', 'Asset Tag ID', 'Assign Date', 'Return Due', 'Days Overdue']}
                    rows={report.overdue.map(({ record, dueDate, daysOverdue }) => ({
                        key: record.id,
                        onOpen: () => openDetail('assignments', 'assign', `assignment:${record.id}`),
                        cells: [
                            <span key="e">
                                {record.employeeName}
                                {record.employeeCode && <span className="block text-xs text-muted-foreground">{record.employeeCode}</span>}
                            </span>,
                            record.assetName,
                            record.assetTag,
                            formatAssetDate(record.assignedDate),
                            formatAssetDate(dueDate),
                            <DaysBadge key="d" days={daysOverdue} tone="danger" suffix="overdue" />,
                        ],
                    }))}
                />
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
                    className="pointer-events-none absolute z-10 rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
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

function DaysBadge({ days, tone, suffix }: { days: number; tone: 'danger' | 'warning'; suffix: 'left' | 'overdue' }) {
    const $ui = useUiText();
    const styles = tone === 'danger'
        ? 'border-destructive/30 bg-destructive/10 text-destructive'
        : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300';
    return (
        <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles}`}>
            <i className={tone === 'danger' ? 'ri-error-warning-line' : 'ri-time-line'} aria-hidden="true" />
            {$ui(suffix === 'left' ? '{{value0}} days left' : '{{value0}} days overdue', { value0: days })}
        </span>
    );
}

function ReportTable({
    head,
    rows,
    empty,
}: {
    head: string[];
    rows: Array<{ key: string; cells: ReactNode[]; onOpen: () => void }>;
    empty: string;
}) {
    const $ui = useUiText();
    if (!rows.length) return <p className="text-sm text-muted-foreground">{$ui(empty)}</p>;
    return (
        <div className="asset-directory-scroll">
            <table className="w-full text-left text-xs">
                <thead>
                    <tr className="border-b border-border text-muted-foreground">
                        {head.map((cell) => (
                            <th key={cell} className="whitespace-nowrap px-2 py-2 font-medium">{$ui(cell)}</th>
                        ))}
                        <th className="w-10 px-2 py-2"><span className="sr-only">{$ui('Actions')}</span></th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={row.key} className="border-b border-border last:border-b-0 hover:bg-accent/40">
                            {row.cells.map((cell, index) => (
                                <td key={index} className="px-2 py-2.5 align-top">{cell}</td>
                            ))}
                            <td className="px-2 py-2.5 text-right">
                                <button
                                    type="button"
                                    onClick={row.onOpen}
                                    aria-label={$ui('View')}
                                    title={$ui('View')}
                                    className="asset-report-no-print inline-grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-primary"
                                >
                                    <i className="ri-arrow-right-up-line" aria-hidden="true" />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
