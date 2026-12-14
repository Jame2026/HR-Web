import { assetToday, formatAssetDateRange, formatExportDate } from "../../assetDates";
import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import { AssetExportMenu } from "../assets/AssetExportMenu";
import { AssetDateRangeFilter } from '../assets/AssetDateRangeFilter';
import { ALL_ASSET_DATES, assetDateRangeBounds } from '../../inventoryFilters';
import { AssetOverview } from "../assets/AssetOverview";
import { AssetBusinessUnitSelect } from '../shared/AssetBusinessUnitSelect';
import { useAssetDetail } from "../../hooks/useAssetDetail";
import { AssetSearchClear } from '@/features/it-assets-tools/it/components/shared/AssetSearchClear';
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { confirmAction } from '@/shared/components/ui/confirmation';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { useUiText } from '@/hooks/useUiText';
import { useStorageImages } from '@/hooks/useStorageImage';
import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from '@/shared/components/ui/dropdown-menu';
import { Popover, PopoverTrigger, PopoverContent } from '@/shared/components/ui/popover';
import { toast } from '@/components/Toast';
import type { AssetRecordEdit, ITAsset, AssetHistoryEvent, Employee, AssetBatchAssignment, AssetBatchReturn } from '../../types';
import { exportAssetRows, type AssetExportFormat } from '../../exportUtils';
import { WARRANTY_MONTHS_HEADER, warrantyMonths } from '../../warrantyDates';
import { AssetAssignmentForm } from './AssetAssignmentForm';
import { AssignmentRecordDetail } from './AssignmentRecordDetail';
import { ImportAssignmentsDialog } from './ImportAssignmentsDialog';
import { ASSIGNMENT_COLUMNS, RETURN_COLUMNS } from './importAssignments';
import { AssignmentRecordEditForm } from './AssignmentRecordEditForm';
import {
    buildAssignmentRecords,
    formatRecordDate,
    getAssignmentAssetLocation,
    type AssignmentRecord,
    type AssignmentTab,
} from './assignmentRecords';

interface AssetAssignmentsTabContentProps {
    assets: ITAsset[];
    history: AssetHistoryEvent[];
    employees: Employee[];
    onCreateAsset: () => void;
    onSaveBatch: (mode: 'assign' | 'return', body: AssetBatchAssignment | AssetBatchReturn) => Promise<boolean>;
    canManage?: boolean;
    loading?: boolean;
    scopeKey?: string;
    listTab?: AssignmentTab;
    onChangeRecord: (id: string, revision: string, values?: AssetRecordEdit, force?: boolean, part?: "assignment" | "return") => Promise<boolean>;
    /** Assets moved out of this BU by Change Status; used only to show their records (BU, cost, status). */
    movedOutAssets?: ITAsset[];
    /**
     * All Business Units view: every BU's assets, history and staff. Records, returns and record edits
     * use it; the Assign form keeps this BU's assets and staff.
     */
    listData?: { assets: ITAsset[]; history: AssetHistoryEvent[]; employees: Employee[] };
    /** Assets counted by the summary cards; same scope as Register Asset. */
    summaryAssets?: ITAsset[];
    /** Reloads asset data; enables Import on the Asset Assignment list. */
    onReload?: () => Promise<void>;
}

type SortKey = 'employeeName' | 'assignedDate' | 'date' | 'remark' | 'status';
export function AssetAssignmentsTabContent({
    assets,
    history,
    employees,
    onCreateAsset,
    onSaveBatch,
    canManage = false,
    loading = false,
    scopeKey = '',
    listTab,
    onChangeRecord,
    movedOutAssets,
    listData,
    summaryAssets,
    onReload,
}: AssetAssignmentsTabContentProps) {
    const $ui = useUiText();
    const [importOpen, setImportOpen] = useState(false);
    // Records also resolve assets moved to another BU (e.g. changed status while assigned), so they keep
    // their status, BU and cost instead of 'Unknown'. The assign/return forms still use this BU's assets.
    const listAssets = listData?.assets ?? assets;
    const listHistory = listData?.history ?? history;
    const listEmployees = listData?.employees ?? employees;
    const recordAssets = useMemo(
        () => (movedOutAssets?.length ? [...listAssets, ...movedOutAssets] : listAssets),
        [listAssets, movedOutAssets],
    );
    const records = useMemo(
        () => buildAssignmentRecords(recordAssets, listHistory, listEmployees),
        [recordAssets, listHistory, listEmployees],
    );
    const assetById = useMemo(() => new Map(recordAssets.map((asset) => [asset.id, asset])), [recordAssets]);
    const today = assetToday();
    const locationByRecord = useMemo(() => new Map(records.map(record =>
        [record.id, getAssignmentAssetLocation(record, assetById.get(record.assetId), listHistory, today)]
    )), [records, assetById, listHistory, today]);
    const employeeById = useMemo(() => new Map(listEmployees.map(employee => [employee.id, employee])), [listEmployees]);
    const photoUrls = useMemo(() => recordAssets.flatMap((asset) => (asset.photo_url ? [asset.photo_url] : [])), [recordAssets]);
    const imageUrls = useStorageImages(photoUrls);
    const assetInfo = (record: AssignmentRecord) => {
        const asset = assetById.get(record.assetId);
        const model = asset?.branch_model?.trim() || record.assetSnapshot?.branch_model?.trim() || record.assetName;
        const brand = asset?.brand?.trim() || record.assetSnapshot?.brand?.trim();
        return {
            model: brand ? `${model} (${brand})` : model,
            specs: asset?.specs || record.assetSnapshot?.specs || '',
            photo: asset?.photo_url ? imageUrls.get(asset.photo_url) : undefined,
            businessUnit: locationByRecord.get(record.id)?.businessUnit || '',
            useFor: asset?.use_for || '',
            serialNumber: asset?.serial_number || '',
            cost: asset?.price == null ? '' : `${asset.price_currency || 'USD'} ${Number(asset.price).toFixed(2)}`,
            purchaseDate: asset?.purchase_date?.slice(0, 10) || '',
            location: locationByRecord.get(record.id)?.location || '',
            condition: record.condition || asset?.condition || '',
        };
    };
    const [tab, setTab] = useState<AssignmentTab>(listTab ?? 'Assigned');
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('all');
    const [employeeFilter, setEmployeeFilter] = useState('all');
    // Same date filter as Register Asset: a "DD/MM/YYYY - DD/MM/YYYY" label, or all dates.
    const [dateRangeLabel, setDateRangeLabel] = useState(ALL_ASSET_DATES);
    const { from, to } = assetDateRangeBounds(dateRangeLabel);
    const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: 'date', asc: false });
    const [selected, setSelected] = useState<string[]>([]);
    const { id: detailId, open: openDetail, close: closeDetail } = useAssetDetail("assignment");
    // Forms live in the URL (form=assign|return|edit-record) so refresh, Back and shared links keep the page.
    const [params, setParams] = useSearchParams();
    const formParam = params.get('form');
    const action: { mode: 'assign' | 'return'; assetIds?: string[] } | null =
        formParam === 'assign' || formParam === 'return'
            ? { mode: formParam, assetIds: params.get('assetIds')?.split(',').filter(Boolean) }
            : null;
    const setAction = (value: { mode: 'assign' | 'return'; assetIds?: string[] } | null) =>
        setParams(
            (current) => {
                const next = new URLSearchParams(current);
                next.delete('detail');
                next.delete('record');
                if (value) {
                    next.set('form', value.mode);
                    if (value.assetIds?.length) next.set('assetIds', value.assetIds.join(','));
                    else next.delete('assetIds');
                } else {
                    next.delete('form');
                    next.delete('assetIds');
                }
                return next;
            },
            { replace: !value },
        );
    const editingId = formParam === 'edit-record' ? params.get('record') : null;
    const setEditing = (record: AssignmentRecord | null) =>
        setParams(
            (current) => {
                const next = new URLSearchParams(current);
                next.delete('detail');
                next.delete('assetIds');
                if (record) {
                    next.set('form', 'edit-record');
                    next.set('record', record.id);
                } else {
                    next.delete('form');
                    next.delete('record');
                }
                return next;
            },
            { replace: !record },
        );
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);
    const query = search.trim().toLowerCase();
    const filtered = records
        .filter(
            (record) =>
                record.kind === tab &&
                // Returned assignments live on the Return page; the Assign page lists only current custody.
                !(tab === 'Assigned' && record.status === 'Returned') &&
                (tab === 'Returned' || status === 'all' || record.status === status) &&
                (employeeFilter === 'all' || record.employeeId === employeeFilter) &&
                (!from || (!!record.date && record.date >= from)) &&
                (!to || (!!record.date && record.date <= to)) &&
                (!query ||
                    [record.employeeName, record.employeeCode, record.assetName, record.assetTag, record.remark, assetInfo(record).serialNumber, assetInfo(record).model, assetInfo(record).specs].some(
                        (value) => value.toLowerCase().includes(query),
                    )),
        )
        .sort((a, b) => (sort.asc ? 1 : -1) * a[sort.key].localeCompare(b[sort.key], undefined, { numeric: true }));
    const selectedRecords = filtered.filter((record) => selected.includes(record.id));
    const allSelected = filtered.length > 0 && filtered.every((record) => selected.includes(record.id));
    const canDelete = (record: AssignmentRecord) =>
        !!record.assignmentId && !!record.sourceId &&
        record.status !== 'Assigned' &&
        (record.kind === 'Returned' || record.status === 'Returned');
    const canForceDelete = (record: AssignmentRecord) =>
        !!record.assignmentId && !!record.sourceId && record.kind === 'Assigned' && record.status === 'Assigned' && !!record.currentAsset;
    const sortable = (key: SortKey) => setSort((current) => ({ key, asc: current.key === key ? !current.asc : true }));
    const change = async (record: AssignmentRecord, values?: AssetRecordEdit, force = false) => {
        if (!canManage || !record.assignmentId || !record.sourceId || pending.current) return false;
        pending.current = true;
        setBusy(true);
        try {
            return await onChangeRecord(record.assignmentId!, record.revision, values, force, record.kind === "Returned" ? "return" : "assignment");
        } finally {
            pending.current = false;
            setBusy(false);
        }
    };
    const deleteOne = async (record: AssignmentRecord) => {
        if (
            !canDelete(record) ||
            !(await confirmAction($ui('Delete this record for "{{name}}"?', { name: record.employeeName })))
        )
            return;
        await change(record);
    };
    const forceDeleteOne = async (record: AssignmentRecord) => {
        if (!canForceDelete(record) || !await confirmAction($ui('Force delete this assignment? The asset will be unassigned and returned to stock. Audit history will be kept.'))) return;
        await change(record, undefined, true);
    };
    const bulk = async (mode: 'return' | 'delete' | 'force') => {
        const choices = selectedRecords.filter((record) =>
            mode === 'return' ? !!record.currentAsset : mode === 'force' ? canForceDelete(record) : canDelete(record),
        );
        if (mode === 'return') {
            if (!choices.length) return;
            if (new Set(choices.map((record) => record.employeeId)).size !== 1) {
                toast($ui('Select one employee'), $ui('Select assets assigned to the same employee.'), 'error');
                return;
            }
            setAction({ mode: 'return', assetIds: choices.map((record) => record.assetId) });
            return;
        }
        if (
            !canManage ||
            !choices.length ||
            pending.current ||
            !(await confirmAction(mode === 'force'
                ? $ui('Force delete {{count}} assignments? The assets will be unassigned and returned to stock. Audit history will be kept.', { count: choices.length })
                : $ui('Delete {{count}} selected records?', { count: choices.length })))
        )
            return;
        pending.current = true;
        setBusy(true);
        let failed = 0;
        try {
            for (const record of choices) {
                const saved = await onChangeRecord(record.assignmentId!, record.revision, undefined, mode === 'force', record.kind === 'Returned' ? 'return' : 'assignment');
                if (!saved) failed++;
            }
            setSelected([]);
            if (failed)
                toast(
                    $ui('Some actions failed'),
                    $ui('{{count}} records could not be processed. Refresh and try again.', { count: failed }),
                    'error',
                );
        } finally {
            pending.current = false;
            setBusy(false);
        }
    };
    // One header row in the same column order as the import template, so an export can be imported again.
    const exportRows = (rows: AssignmentRecord[], format: AssetExportFormat) => {
        const employeeById = new Map(listEmployees.map((employee) => [employee.id, employee]));
        const columns = tab === 'Assigned' ? ASSIGNMENT_COLUMNS : RETURN_COLUMNS;
        return exportAssetRows(
            rows.map((record, index) => {
                const info = assetInfo(record);
                const values: Record<string, string | number> = {
                    'No.': index + 1,
                    ID: record.employeeCode,
                    'Employee Name': record.employeeName,
                    Division: employeeById.get(record.employeeId)?.division || '',
                    Department: record.department,
                    'Business Unit': info.businessUnit,
                    Location: info.location,
                    'Date Assign': formatExportDate(tab === 'Assigned' ? record.date : record.assignedDate),
                    'Date Return': formatExportDate(record.date),
                    'Assign For': record.assignFor || 'Full Day',
                    'Return Due Date': record.toDate && !record.toDateNever ? formatExportDate(record.toDate) : 'Never',
                    'Asset Model': info.model,
                    Specs: info.specs,
                    'Asset Tag': record.assetTag,
                    'Use For': info.useFor,
                    'Serial Number': info.serialNumber,
                    'Asset Cost': info.cost,
                    'Purchase Date': formatExportDate(info.purchaseDate),
                    [WARRANTY_MONTHS_HEADER]: warrantyMonths(assetById.get(record.assetId) ?? {}),
                    Condition: info.condition,
                    Remark: record.remark,
                    'Assign Note': record.verificationNotes || '',
                    'Return Note': record.verificationNotes || '',
                    'Assignment Status': record.status,
                    'Return Status': record.status,
                };
                return Object.fromEntries(columns.map((column) => [column, values[column] ?? '']));
            }),
            tab === 'Assigned' ? 'asset_assignments' : 'asset_returns',
            format,
        );
    };
    const detail = records.find((record) => record.id === detailId);
    const editing = editingId ? records.find((record) => record.id === editingId && !!record.sourceId) ?? null : null;
    if (canManage && action)
        return (
            <AssetAssignmentForm
                key={`${scopeKey}:${action.mode}-${action.assetIds?.join(',') || ''}`}
                mode={action.mode}
                initialAssetIds={action.assetIds}
                assets={action.mode === 'return' ? listAssets : assets}
                employees={action.mode === 'return' ? listEmployees : employees}
                history={action.mode === 'return' ? listHistory : history}
                onClose={() => {
                    setAction(null);
                    setSelected([]);
                }}
                onSave={onSaveBatch}
            />
        );
    if (canManage && editing)
        return (
            <AssignmentRecordEditForm
                key={editing.id}
                record={editing}
                records={records}
                assets={listAssets}
                employees={listEmployees}
                onClose={() => setEditing(null)}
                onSave={change}
            />
        );
    if (detail) return (
        <div key={detail.id} className="asset-page-enter">
            <AssignmentRecordDetail record={detail} employee={listEmployees.find(employee => employee.id === detail.employeeId)}
                returnLocation={detail.kind === 'Returned' ? locationByRecord.get(detail.id) : undefined} onBack={closeDetail} />
        </div>
    );
    const control =
        'inline-flex min-h-9 items-center gap-2 rounded-lg border border-input bg-card px-3 py-1.5 text-xs text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';
    const field = 'w-full rounded-lg border border-input bg-white px-3 py-2 text-sm';
    const filterEmployees = [
        ...new Map(
            records
                .filter((record) => record.kind === tab && record.employeeId)
                .map((record) => [record.employeeId, record.employeeName]),
        ).entries(),
    ];
    const selectTab = (value: AssignmentTab) => {
        setTab(value);
        setSelected([]);
        setStatus('all');
        setEmployeeFilter('all');
        setSearch('');
    };
    return (
        <div key="assignment-list" className="asset-page-enter min-w-0 w-full space-y-4">
            {!listTab && <div
                role="tablist"
                aria-label={$ui('Assignment and Return')}
                className="flex gap-5 border-b border-border"
                onKeyDown={(event) => {
                    if (busy || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                    event.preventDefault();
                    const value: AssignmentTab =
                        event.key === 'Home'
                            ? 'Assigned'
                            : event.key === 'End'
                              ? 'Returned'
                              : tab === 'Assigned'
                                ? 'Returned'
                                : 'Assigned';
                    selectTab(value);
                    document.getElementById(`asset-${value}-tab`)?.focus();
                }}
            >
                {(['Assigned', 'Returned'] as const).map((value) => (
                    <button
                        key={value}
                        id={`asset-${value}-tab`}
                        type="button"
                        role="tab"
                        tabIndex={tab === value ? 0 : -1}
                        aria-selected={tab === value}
                        aria-controls="asset-assignment-panel"
                        disabled={busy}
                        onClick={() => selectTab(value)}
                        className={`border-b-2 pb-3 text-sm ${tab === value ? 'border-primary font-medium text-primary' : 'border-transparent text-muted-foreground'}`}
                    >
                        {$ui(value === 'Assigned' ? 'Asset Assignment' : 'Return')}
                    </button>
                ))}
            </div>}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="asset-directory-heading">{$ui(tab === 'Assigned' ? 'Asset Assignment' : listTab ? 'Return Asset' : 'Return')}</h2>
                {canManage && (listTab ? (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => setAction({ mode: listTab === 'Assigned' ? 'assign' : 'return' })}
                        className="asset-directory-create bg-primary text-primary-foreground"
                    >
                        {$ui(listTab === 'Assigned' ? 'Assign Asset' : 'Return Asset')}
                    </button>
                ) : (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                disabled={busy}
                                aria-label={$ui('Assignment actions')}
                                className="asset-action inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs text-primary-foreground"
                            >
                                {$ui(tab === 'Assigned' ? 'Asset Assignment' : 'Return')}
                                <i className="ri-arrow-down-s-line" aria-hidden="true" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent data-asset-popup="" align="end">
                            <DropdownMenuItem
                                disabled={!assets.some((asset) => !asset.employee_id && asset.status === 'inventory')}
                                onSelect={() => setAction({ mode: 'assign' })}
                            >
                                {$ui('Assign Asset')}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                disabled={!listAssets.some((asset) => asset.employee_id)}
                                onSelect={() => setAction({ mode: 'return' })}
                            >
                                {$ui('Return Asset')}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onCreateAsset}>{$ui('Create Asset')}</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                ))}
            </div>
            <AssetOverview assets={summaryAssets ?? listAssets} loading={loading} />
            <section
                id="asset-assignment-panel"
                role={listTab ? undefined : "tabpanel"}
                aria-labelledby={listTab ? undefined : `asset-${tab}-tab`}
                className="asset-directory"
            >
                <div className="asset-directory-toolbar flex flex-wrap items-center justify-between gap-3">
                    <div className="relative w-full sm:max-w-sm">
                        <label htmlFor="asset-assignment-search" className="sr-only">
                            {$ui(tab === 'Assigned' ? 'Search assignments' : 'Search returns')}
                        </label>
                        <input
                            id="asset-assignment-search"
                            value={search}
                            onChange={(event) => {
                                setSearch(event.target.value);
                                setSelected([]);
                            }}
                            placeholder={$ui('Search...')}
                            className={`${field} h-10 rounded-lg bg-muted/40 pr-16`}
                        />
                        {search ? (
                            <AssetSearchClear
                                onClear={() => {
                                    setSearch('');
                                    setSelected([]);
                                }}
                                className="absolute right-1 top-1/2 -translate-y-1/2"
                            />
                        ) : (
                            <i
                                className="ri-search-line absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                                aria-hidden="true"
                            />
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <AssetBusinessUnitSelect onChange={() => setSelected([])} />
                        {canManage && (
                            <>
                                {/* Same menu as Register Asset: select or clear rows, then act on the selection. */}
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <button type="button" disabled={busy} className={control}>
                                            {$ui('Bulk Action')}
                                            <i className="ri-arrow-down-s-line" aria-hidden="true" />
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent data-asset-popup="" align="end">
                                        <DropdownMenuItem
                                            disabled={!filtered.length || allSelected}
                                            onSelect={() => setSelected(filtered.map((record) => record.id))}
                                        >
                                            <i className="ri-checkbox-multiple-line" aria-hidden="true" />
                                            {$ui('Select All')}
                                        </DropdownMenuItem>
                                        {!!selectedRecords.length && (
                                            <DropdownMenuItem onSelect={() => setSelected([])}>
                                                <i className="ri-checkbox-blank-line" aria-hidden="true" />
                                                {$ui('Clear Selection (')}{selectedRecords.length})
                                            </DropdownMenuItem>
                                        )}
                                        {!!selectedRecords.length && (
                                            <>
                                                {tab === 'Assigned' && (
                                                    <DropdownMenuItem
                                                        disabled={!selectedRecords.some((record) => record.currentAsset)}
                                                        onSelect={() => void bulk('return')}
                                                    >
                                                        <i className="ri-arrow-go-back-line" aria-hidden="true" />
                                                        {$ui('Return Selected')}
                                                    </DropdownMenuItem>
                                                )}
                                                <DropdownMenuItem
                                                    disabled={selectedRecords.some((record) => !canDelete(record))}
                                                    className="text-destructive focus:text-destructive"
                                                    onSelect={() => void bulk('delete')}
                                                >
                                                    <i className="ri-delete-bin-line" aria-hidden="true" />
                                                    {$ui('Delete Selected ({{value0}})', { value0: selectedRecords.length })}
                                                </DropdownMenuItem>
                                                {tab === 'Assigned' && (
                                                    <DropdownMenuItem
                                                        disabled={selectedRecords.some((record) => !canForceDelete(record))}
                                                        className="text-destructive focus:text-destructive"
                                                        onSelect={() => void bulk('force')}
                                                    >
                                                        <i className="ri-delete-bin-2-line" aria-hidden="true" />
                                                        {$ui('Force Delete Selected')}
                                                    </DropdownMenuItem>
                                                )}
                                            </>
                                        )}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                                {onReload && (
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => setImportOpen(true)}
                                        title={$ui(tab === 'Assigned' ? 'Import Asset Assignments' : 'Import Asset Returns')}
                                        className={control}
                                    >
                                        <i className="ri-upload-2-line" aria-hidden="true" />
                                        {$ui('Import')}
                                    </button>
                                )}
                            </>
                        )}
                        <AssetExportMenu disabled={!filtered.length}
                            onExport={(format) => exportRows(selectedRecords.length ? selectedRecords : filtered, format)} />
                        <AssetDateRangeFilter
                            dateRangeLabel={dateRangeLabel}
                            fieldLabel={tab === 'Assigned' ? 'Assign Date' : 'Return Date'}
                            setDateRangeLabel={(label) => {
                                setDateRangeLabel(label);
                                setSelected([]);
                            }}
                        />
                        <Popover>
                            <PopoverTrigger asChild>
                                <button type="button" className={control}>
                                    {$ui('Filter')}
                                    <i className="ri-arrow-down-s-line" aria-hidden="true" />
                                </button>
                            </PopoverTrigger>
                            <PopoverContent data-asset-popup="" align="end" className="max-w-[calc(100vw-32px)] space-y-3">
                                {tab === 'Assigned' && <div>
                                    <label htmlFor="record-status-filter" className="mb-1 block text-xs">
                                        {$ui('Assignment Status')}
                                    </label>
                                    <AssetSelect
                                        id="record-status-filter"
                                        value={status}
                                        onChange={(event) => {
                                            setStatus(event.target.value);
                                            setSelected([]);
                                        }}
                                        className={field}
                                    >
                                        <option value="all">{$ui('All Statuses')}</option>
                                        {['Assigned', 'Unknown'].map((value) => (
                                            <option key={value} value={value}>
                                                {$ui(value)}
                                            </option>
                                        ))}
                                    </AssetSelect>
                                </div>}
                                <div>
                                    <label htmlFor="record-employee-filter" className="mb-1 block text-xs">
                                        {$ui('Employee Name')}
                                    </label>
                                    <AssetSelect
                                        id="record-employee-filter"
                                        value={employeeFilter}
                                        onChange={(event) => {
                                            setEmployeeFilter(event.target.value);
                                            setSelected([]);
                                        }}
                                        className={field}
                                    >
                                        <option value="all">{$ui('All Employees')}</option>
                                        {filterEmployees.map(([id, name]) => (
                                            <option key={id} value={id}>
                                                {name}
                                            </option>
                                        ))}
                                    </AssetSelect>
                                </div>
                            </PopoverContent>
                        </Popover>
                    </div>
                </div>
                <div className="asset-directory-scroll">
                    <table className="asset-directory-table w-full text-left text-xs">
                        <thead>
                            <tr className="border-b border-border text-muted-foreground">
                                {canManage && (
                                    <th className="px-3 py-3">
                                        <input
                                            type="checkbox"
                                            aria-label={$ui('Select all records')}
                                            checked={allSelected}
                                            ref={(element) => {
                                                if (element)
                                                    element.indeterminate = selectedRecords.length > 0 && !allSelected;
                                            }}
                                            onChange={() =>
                                                setSelected(allSelected ? [] : filtered.map((record) => record.id))
                                            }
                                            disabled={busy}
                                        />
                                    </th>
                                )}
                                <th className="w-12 px-3 py-3 font-medium">{$ui('No.')}</th>
                                {(
                                    [
                                        ['employeeName', 'Employee Name'],
                                        // Returns show their assign date left of the return date.
                                        ...(tab === 'Assigned' ? [] : [['assignedDate', 'Assign Date']] as const),
                                        ['date', tab === 'Assigned' ? 'Assign Date' : 'Return Date'],
                                    ] as const
                                ).map(([key, label]) => (
                                    <th
                                        key={key}
                                        aria-sort={sort.key === key ? (sort.asc ? 'ascending' : 'descending') : 'none'}
                                        className="px-3 py-3 font-medium"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => sortable(key)}
                                            className="inline-flex items-center gap-2 whitespace-nowrap"
                                        >
                                            {$ui(label)}
                                            <i className="ri-arrow-up-down-line" aria-hidden="true" />
                                        </button>
                                    </th>
                                ))}
                                {/* Related fields share a column (shown underneath) so the table fits without horizontal scrolling. */}
                                {['Brand & Model', 'Business Unit (BU)', 'PURCHASE & COST', 'Condition'].map((label) => (
                                    <th key={label} className={`whitespace-nowrap px-3 py-3 font-medium${label === 'Brand & Model' ? ' w-[360px] max-w-[360px]' : ''}`}>{$ui(label)}</th>
                                ))}
                                <th
                                    aria-sort={sort.key === 'remark' ? (sort.asc ? 'ascending' : 'descending') : 'none'}
                                    className="px-3 py-3 font-medium"
                                >
                                    <button type="button" onClick={() => sortable('remark')}>
                                        {$ui('Remark')}
                                    </button>
                                </th>
                                <th className="px-3 py-3 font-medium">{$ui('Assignment Status')}</th>
                                <th className="relative w-14 px-3 py-3">
                                    <span className="sr-only">{$ui('Actions')}</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody aria-busy={loading}>
                            {filtered.map((record, index) => {
                                const info = assetInfo(record);
                                const employee = employeeById.get(record.employeeId);
                                const linkedEmployee = assetById.get(record.assetId)?.employees;
                                const sameEmployee = linkedEmployee?.id === record.employeeId ? linkedEmployee : undefined;
                                const organization = [...new Set([
                                    employee?.department?.trim() || sameEmployee?.department?.trim() || record.department?.trim(),
                                    employee?.division?.trim() || sameEmployee?.division?.trim(),
                                ].filter(Boolean))].join(' · ');
                                return (
                                <tr
                                    key={record.id}
                                    className="border-b border-border last:border-b-0 hover:bg-accent/40"
                                >
                                    {canManage && (
                                        <td className="px-3 py-3">
                                            <input
                                                type="checkbox"
                                                aria-label={`${$ui('Select record')}: ${record.employeeName} · ${record.assetName}`}
                                                checked={selected.includes(record.id)}
                                                onChange={() =>
                                                    setSelected((current) =>
                                                        current.includes(record.id)
                                                            ? current.filter((id) => id !== record.id)
                                                            : [...current, record.id],
                                                    )
                                                }
                                                disabled={busy}
                                            />
                                        </td>
                                    )}
                                    <td className="px-3 py-3">{index + 1}</td>
                                    <td className="px-3 py-3">
                                        <button
                                            type="button"
                                            onClick={() => openDetail(record.id)}
                                            className="text-left font-medium hover:text-primary"
                                        >
                                            {record.employeeName}
                                        </button>
                                        {organization && (
                                            <p className="mt-1 text-xs text-muted-foreground">{organization}</p>
                                        )}
                                    </td>
                                    {tab !== 'Assigned' && (
                                        <td className="whitespace-nowrap px-3 py-3">{record.assignedDate ? formatRecordDate(record.assignedDate) : '—'}</td>
                                    )}
                                    <td className="whitespace-nowrap px-3 py-3">{formatRecordDate(record.date)}</td>
                                    <td className="w-[360px] max-w-[360px] px-3 py-3">
                                        <div className="flex min-w-0 max-w-full items-start gap-2">
                                            {info.photo ? (
                                                <img src={info.photo} alt="" className="size-6 shrink-0 rounded-xs border border-border object-cover" />
                                            ) : (
                                                <span className="grid size-6 shrink-0 place-items-center rounded-xs border border-border bg-muted text-muted-foreground" aria-hidden="true">
                                                    <i className="ri-computer-line text-xs" />
                                                </span>
                                            )}
                                            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                                <p className="break-words font-medium">{info.model}</p>
                                                <p title={info.specs || undefined} className="mt-1 truncate text-xs text-muted-foreground">
                                                    {info.specs || '—'}
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-3 py-3">
                                        <p className="break-words">{info.businessUnit || '—'}</p>
                                        {info.location && (
                                            <p className="mt-1 break-words text-xs text-muted-foreground">{info.location}</p>
                                        )}
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                                        <p className="text-[13px] font-medium">{info.cost || '—'}</p>
                                        <p className="mt-[3px] text-[13px] font-normal text-[#8b949e]">{formatRecordDate(info.purchaseDate)}</p>
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-3">
                                        <span className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                                            {info.condition ? $ui(info.condition) : '—'}
                                        </span>
                                    </td>
                                    <td className="max-w-xs px-3 py-3">
                                        <p className="whitespace-pre-wrap break-words">{record.remark || '—'}</p>
                                    </td>
                                    <td className="px-3 py-3">
                                        <div className="flex flex-col items-start gap-1">
                                            <StatusBadge
                                                status={record.status === 'Assigned' ? 'ASSIGNED' : 'COMPLETED'}
                                                label={$ui(record.status)}
                                                size="sm"
                                            />
                                        </div>
                                    </td>
                                    <td className="px-3 py-3 text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    aria-label={`${$ui('Record actions')}: ${record.employeeName} · ${record.assetName}`}
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                >
                                                    <i className="ri-more-2-fill text-lg" aria-hidden="true" />
                                                </button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent data-asset-popup="" align="end">
                                                <DropdownMenuItem onSelect={() => openDetail(record.id)}>
                                                    {$ui('View')}
                                                </DropdownMenuItem>
                                                {canManage && (
                                                    <>
                                                        {record.currentAsset && (
                                                            <DropdownMenuItem
                                                                onSelect={() =>
                                                                    setAction({
                                                                        mode: 'return',
                                                                        assetIds: [record.assetId],
                                                                    })
                                                                }
                                                            >
                                                                {$ui('Return')}
                                                            </DropdownMenuItem>
                                                        )}
                                                        <DropdownMenuItem
                                                            disabled={!record.sourceId || !record.assignmentId}
                                                            onSelect={() => setEditing(record)}
                                                        >
                                                            {$ui('Edit')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            disabled={!canDelete(record)}
                                                            className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                                                            onSelect={() => void deleteOne(record)}
                                                        >
                                                            {$ui('Delete')}
                                                        </DropdownMenuItem>
                                                        {canForceDelete(record) && <DropdownMenuItem
                                                            className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                                                            onSelect={() => void forceDeleteOne(record)}
                                                        >
                                                            {$ui('Force Delete')}
                                                        </DropdownMenuItem>}
                                                    </>
                                                )}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </td>
                                </tr>
                                );
                            })}
                            {!filtered.length && (
                                <tr>
                                    <td
                                        colSpan={(canManage ? 11 : 10) + (tab === 'Assigned' ? 0 : 1)}
                                        className="px-3 py-8 text-center text-muted-foreground"
                                    >
                                        <span role={loading ? 'status' : undefined}>{$ui(loading ? 'Loading...' : 'No records found')}</span>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
            {importOpen && onReload && (
                <ImportAssignmentsDialog
                    mode={tab === 'Assigned' ? 'assign' : 'return'}
                    employees={listEmployees}
                    assets={listAssets}
                    currentAssignment={(assetId) => {
                        const open = records.find((record) => record.kind === 'Assigned' && record.currentAsset?.id === assetId);
                        return open ? { id: open.assignmentId, date: open.date } : undefined;
                    }}
                    onClose={() => setImportOpen(false)}
                    onImported={onReload}
                />
            )}
        </div>
    );
}
