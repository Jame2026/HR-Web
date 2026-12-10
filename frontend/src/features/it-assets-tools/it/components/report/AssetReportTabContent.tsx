import { formatAssetDate, formatAssetDateTime } from '../../assetDates';
import { useMemo, useState } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { toast } from '@/components/Toast';
import { AssetSelect } from '../shared/AssetSelect';
import { AssetOverview } from '../assets/AssetOverview';
import { AssetBusinessUnitSelect } from '../shared/AssetBusinessUnitSelect';
import { useAssetBuScope } from '../shared/assetBuScope';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/shared/components/ui/dropdown-menu';
import { buildAssignmentRecords, formatRecordDate, personName } from '../assignments/assignmentRecords';
import type { AssetHistoryEvent, Employee, ITAsset, AssetStatusDefinition } from '../../types';
import type { AssetWorkflowRequest } from '../assignments/workflowTypes';
import type { AssetCategoryCardConfig } from '../../constants';
import { assetCategoryId } from '../categories/tab/assetCategoryMembership';
import { assetStatusConfig, assetStatusOptions, matchesAssetStatus } from '../../assetStatuses';
import { CORE_CATEGORIES, coreCategory, coreCsv, coreExportRows, coreModel, coreStatus, filterCoreAssets } from './assetCore';
import { printAssetReport } from './printAssetReport';
import '../../asset-ui.css';
import './assetCore.css';

interface Props {
    assets: ITAsset[];
    history: AssetHistoryEvent[];
    employees: Employee[];
    requests?: AssetWorkflowRequest[];
    requestsLoading?: boolean;
    showRequests?: boolean;
    categoryNames?: string[];
    categoryDefinitions?: AssetCategoryCardConfig[];
    statusDefinitions?: AssetStatusDefinition[];
    canManage?: boolean;
    loading?: boolean;
    onAdd?: () => void;
    onEdit?: (asset: ITAsset) => void;
    onDelete?: (asset: ITAsset) => void;
    onViewDetails: (asset: ITAsset) => void;
}

export function AssetReportTabContent({ assets, employees, history, categoryNames, categoryDefinitions = [], statusDefinitions, canManage = false, loading = false,
    onAdd, onEdit, onDelete, onViewDetails }: Props) {
    const t = useUiText();
    const buScope = useAssetBuScope();
    const [category, setCategory] = useState('');
    const [assetId, setAssetId] = useState('');
    const [status, setStatus] = useState('');
    const [search, setSearch] = useState('');
    const [printing, setPrinting] = useState(false);
    const [exporting, setExporting] = useState(false);
    const categories = useMemo(() => [...new Set([
        ...(categoryNames || []), ...assets.map(asset => asset.category),
    ].filter(name => name?.trim()))].sort(), [assets, categoryNames]);
    const selectedCategory = categories.includes(category) ? category : '';
    const categoryAssets = useMemo(() => assets.filter(asset => !selectedCategory || asset.category === selectedCategory), [assets, selectedCategory]);
    const selectedAssetId = categoryAssets.some(asset => asset.id === assetId) ? assetId : '';
    const scopedAssets = useMemo(() => categoryAssets.filter(asset => !selectedAssetId || asset.id === selectedAssetId), [categoryAssets, selectedAssetId]);
    const statuses = useMemo(() => assetStatusOptions(assets, statusDefinitions), [assets, statusDefinitions]);
    const selectedStatus = statuses.some(option => option.value === status) ? status : '';
    const visible = useMemo(() => filterCoreAssets(scopedAssets.filter(asset => !selectedStatus || matchesAssetStatus(asset, selectedStatus)), '', '', search), [scopedAssets, selectedStatus, search]);
    const holder = (asset: ITAsset) => personName(employees.find(e => e.id === asset.employee_id) || asset.employees) || t('Unassigned');
    const money = (asset: ITAsset) => {
        const value = Number(asset.price || 0);
        const currency = asset.price_currency || 'USD';
        try { return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value); }
        catch { return `${currency} ${value.toFixed(2)}`; }
    };
    const reset = () => { setCategory(''); setAssetId(''); setStatus(''); setSearch(''); };
    const hasFilters = !!(search || selectedCategory || selectedAssetId || selectedStatus || (buScope?.canViewAll && !buScope.allBranches));
    const clearFilters = () => {
        reset();
        if (buScope?.canViewAll) buScope.setAllBranches(true);
    };
    const download = async (format: 'csv' | 'xlsx') => {
        if (exporting) return;
        setExporting(true);
        try {
            const filename = `asset_register_${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh' }).format(new Date())}`;
            if (format === 'xlsx') {
                const { utils, writeFile } = await import('@/lib/xlsx');
                const workbook = utils.book_new();
                const sheet = utils.aoa_to_sheet(coreExportRows(visible, holder));
                sheet['!cols'] = [22, 18, 32, 42, 24, 22, 22, 28, 18, 18, 14, 12].map(wch => ({ wch }));
                sheet['!freezeRows'] = 1;
                sheet['!autoFilter'] = true;
                sheet['!wrapText'] = true;
                utils.book_append_sheet(workbook, sheet, 'Asset Register');
                writeFile(workbook, `${filename}.xlsx`);
            } else {
                const blob = new Blob([coreCsv(visible, holder)], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `${filename}.csv`;
                link.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            }
        } catch {
            toast(t('Error'), t('Could not export or print the report.'), 'error');
        } finally { setExporting(false); }
    };
    const receipt = async (asset: ITAsset) => {
        if (printing) return;
        setPrinting(true);
        const assignment = buildAssignmentRecords(assets, history, employees).find(record =>
            record.kind === 'Assigned' && record.currentAsset?.id === asset.id);
        try {
            await printAssetReport({
                title: t('Asset Handover Receipt'), organization: asset.branches?.name || 'AssetCore', period: formatAssetDate(assignment?.date),
                labels: { filters: t('Details'), summary: t('Asset Handover Receipt'), period: t('Handover Date'), generated: t('Generated'), noRecords: t('No records found') },
                generatedAt: formatAssetDateTime(new Date()),
                filters: [], cards: [], overview: [],
                details: [{ sheet: 'Handover Receipt', title: t('Asset Handover Receipt'), columns: [t('Field'), t('Details')], rows: [
                    [t('Asset Tag'), asset.asset_tag || '—'], [t('Category'), asset.category || '—'],
                    [t('Brand & Model'), coreModel(asset)],
                    [t('Specifications'), asset.specs || '—'], [t('Serial Number'), asset.serial_number || '—'],
                    [t('Phone Number'), asset.phone_number || '—'],
                    [t('Assigned To'), holder(asset)], [t('Department'), employees.find(e => e.id === asset.employee_id)?.department || asset.employees?.department || '—'],
                    [t('Business Unit (BU)'), asset.branches?.name || '—'], [t('Condition'), asset.condition || '—'],
                    [t('Handover Date'), assignment?.date || '—'],
                    [t('Accessories / Remarks'), assignment?.remark || asset.description || '—'],
                    [t('Issued by / Signature'), '____________________________'],
                    [t('Received by / Signature'), '____________________________'],
                ] }],
            }, '/logo-mark.png');
        } catch {
            toast(t('Error'), t('Could not export or print the report.'), 'error');
        } finally { setPrinting(false); }
    };
    return <section className="asset-core" aria-label="Asset Company">
        <header className="core-header">
            <div className="core-brand"><div><h1>Asset Company</h1><p>{t('Company IT & Equipment Register')}</p></div></div>
            <div className="core-actions">
                <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild><button className="inline-flex h-10 items-center gap-2 rounded-lg border border-input bg-card px-3 text-xs font-medium hover:bg-muted disabled:opacity-50" type="button" disabled={loading || exporting} aria-busy={exporting}><i className={exporting ? "ri-loader-4-line animate-spin" : "ri-download-2-line"} aria-hidden="true" />{t('Export')}<i className="ri-arrow-down-s-line" aria-hidden="true" /></button></DropdownMenuTrigger>
                    <DropdownMenuContent data-asset-popup="" align="end">
                        <DropdownMenuLabel>{t('Export Data')}</DropdownMenuLabel>
                        <DropdownMenuItem onSelect={() => void download('xlsx')}><i className="ri-file-excel-line text-emerald-700" aria-hidden="true" />{t('Export as Excel')}</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => void download('csv')}><i className="ri-file-text-line text-blue-600" aria-hidden="true" />{t('Export as CSV')}</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
                {canManage && <button className="core-button core-primary" type="button" disabled={loading} onClick={onAdd}><i className="ri-add-line" aria-hidden="true" />{t('Add Asset')}</button>}
            </div>
        </header>
        <AssetOverview assets={assets} loading={loading} />
        <div className="core-filter-panel">
            <div className="core-filter-controls">
                <AssetBusinessUnitSelect className="core-filter-select" labelClassName="core-filter-label" onChange={reset} />
                <div className="core-filter-field"><span>{t('Category')}</span>
                    <AssetSelect aria-label={t('Category')} value={selectedCategory} disabled={loading} onChange={event => { setCategory(event.target.value); setAssetId(''); setStatus(''); }} className="core-filter-select">
                        <option value="">{t('All Categories')}</option>
                        {categories.map(name => <option key={name} value={name}>{name}</option>)}
                    </AssetSelect>
                </div>
                <div className="core-filter-field"><span>{t('Asset')}</span>
                    <AssetSelect aria-label={t('Asset')} value={selectedAssetId} disabled={loading} onChange={event => { setAssetId(event.target.value); setStatus(''); }} className="core-filter-select">
                        <option value="">{t('All Assets')}</option>
                        {categoryAssets.map(asset => <option key={asset.id} value={asset.id}>{coreModel(asset)} · {asset.asset_tag || asset.serial_number || asset.id}</option>)}
                    </AssetSelect>
                </div>
                <div className="core-filter-field"><span>{t('Status')}</span>
                    <AssetSelect aria-label={t('Status')} value={selectedStatus} disabled={loading} onChange={event => setStatus(event.target.value)} className="core-filter-select"><option value="">{t('Status: All')}</option>{statuses.map(option => <option key={option.value} value={option.value}>{t(option.label)}</option>)}</AssetSelect>
                </div>
            </div>
            <div className="core-filter-row"><div className="core-search"><i className="ri-search-line" aria-hidden="true" /><input aria-label={t('Search assets')} placeholder={t('Search by Asset Tag (IT-LAP-001), Brand/Model, Serial/Phone #')} value={search} onChange={e => setSearch(e.target.value)} /></div>
                {hasFilters && <button className="core-button shrink-0" type="button" aria-label={t('Clear filters')} title={t('Clear filters')} onClick={event => {
                    clearFilters();
                    event.currentTarget.parentElement?.querySelector('input')?.focus();
                }}><i className="ri-close-line" aria-hidden="true" />{t('Clear')}</button>}
            </div>
        </div>
        <div className="core-register">
            <div className="core-register-heading"><div><h2>{t('Asset Register')}</h2><span aria-live="polite">{visible.length} {t('of')} {assets.length}</span></div><p>{t('View Details opens asset movement history. Receipt prints a handover sheet.')}</p></div>
            <div className="core-table-scroll"><table aria-label={t('Asset Register')}><thead><tr>{['ASSET TAG', 'CATEGORY', 'BRAND & MODEL', 'Use For', 'SERIAL / PHONE #', 'ASSIGNED TO', 'STATUS', 'PURCHASE & COST', 'ACTIONS'].map(h => <th key={h}>{t(h)}</th>)}</tr></thead>
                <tbody aria-busy={loading}>{loading ? [0,1,2].map(i => <tr key={i} aria-hidden="true">{Array.from({length:9}, (_,j) => <td key={j}><Skeleton className="h-6 w-24" /></td>)}</tr>) : visible.map(a => {
                    const state = coreStatus(a); const statusStyle = assetStatusConfig(a); const employee = employees.find(e => e.id === a.employee_id);
                    const department = employee?.department?.trim() || a.employees?.department?.trim();
                    const division = employee?.division?.trim() || a.employees?.division?.trim();
                    const organization = [department, division].filter(Boolean).join(' · ') || '—';
                    const categoryLabel = CORE_CATEGORIES.find(c => c.key === coreCategory(a));
                    const definition = categoryDefinitions.find(item => item.id === assetCategoryId(a, categoryDefinitions));
                    const categoryColor = definition?.color && /^#[0-9a-fA-F]{6}$/.test(definition.color) ? definition.color : '#2563eb';
                    const categoryStyle = {
                        backgroundColor: `${categoryColor}12`,
                        color: `color-mix(in srgb, ${categoryColor} 75%, var(--core-ink))`,
                        borderColor: `${categoryColor}33`,
                    };
                    return <tr key={a.id}><td><code className="core-tag">{a.asset_tag || '—'}</code></td><td><span className="core-category" style={categoryStyle}><i className={categoryLabel?.icon || 'ri-box-3-line'} aria-hidden="true" />{a.category || '—'}</span></td>
                        <td><strong>{coreModel(a)}</strong><small className="core-specs" title={a.specs || a.description || undefined}>{a.specs || a.description || '—'}</small></td>
                        <td>{a.use_for || '—'}</td>
                        <td className="core-identifiers">{a.serial_number && <p>SN: {a.serial_number}</p>}{a.phone_number && <p>{a.phone_number}</p>}{!a.serial_number && !a.phone_number && '—'}</td>
                        <td>{a.employee_id ? <><strong>{holder(a)}</strong><small>{organization}</small></> : <em>{t('Unassigned')}</em>}</td>
                        <td><span style={statusStyle.style} className={`core-state ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}><b aria-hidden="true" style={statusStyle.dotStyle} />{t(state)}</span></td>
                        <td><strong>{money(a)}</strong><small>{formatRecordDate(a.purchase_date || '')}</small></td>
                        <td><div className="core-row-actions"><DropdownMenu modal={false}>
                            <DropdownMenuTrigger asChild><button type="button" aria-label={`${t('Actions')}: ${a.asset_tag || a.name}`} title={t('Actions')}><i className="ri-more-2-fill text-lg" aria-hidden="true" /></button></DropdownMenuTrigger>
                            <DropdownMenuContent data-asset-popup="" align="end">
                                <DropdownMenuItem onSelect={() => onViewDetails(a)}><i className="ri-eye-line" aria-hidden="true" />{t('View Details')}</DropdownMenuItem>
                                <DropdownMenuItem disabled={printing} onSelect={() => void receipt(a)}><i className="ri-file-text-line" aria-hidden="true" />{t('Receipt')}</DropdownMenuItem>
                                {canManage && <><DropdownMenuItem onSelect={() => onEdit?.(a)}><i className="ri-pencil-line" aria-hidden="true" />{t('Edit')}</DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem className="text-destructive focus:text-destructive" disabled={!!a.employee_id} onSelect={() => onDelete?.(a)}><i className="ri-delete-bin-line" aria-hidden="true" />{t('Delete')}</DropdownMenuItem></>}
                            </DropdownMenuContent>
                        </DropdownMenu>
                        </div></td></tr>;
                })}{!loading && !visible.length && <tr><td colSpan={9} className="core-empty">{t('No matching assets found')}</td></tr>}</tbody></table></div>
        </div>
    </section>;
}
