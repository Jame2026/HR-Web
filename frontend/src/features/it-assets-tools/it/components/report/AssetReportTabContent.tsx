import { useMemo, useState } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { toast } from '@/components/Toast';
import { AssetSelect } from '../shared/AssetSelect';
import { AssetBusinessUnitSelect } from '../shared/AssetBusinessUnitSelect';
import { useAssetBuScope } from '../shared/assetBuScope';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/shared/components/ui/dropdown-menu';
import { buildAssignmentRecords, personName } from '../assignments/assignmentRecords';
import type { AssetHistoryEvent, Employee, ITAsset } from '../../types';
import type { AssetWorkflowRequest } from '../assignments/workflowTypes';
import { formatMoney } from './assetReport';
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
    canManage?: boolean;
    loading?: boolean;
    onAdd?: () => void;
    onEdit?: (asset: ITAsset) => void;
    onDelete?: (asset: ITAsset) => void;
    onAssign?: (asset: ITAsset) => void;
}

export function AssetReportTabContent({ assets, employees, history, canManage = false, loading = false,
    onAdd, onEdit, onDelete, onAssign }: Props) {
    const t = useUiText();
    const buScope = useAssetBuScope();
    const [category, setCategory] = useState('');
    const [assetId, setAssetId] = useState('');
    const [status, setStatus] = useState('');
    const [search, setSearch] = useState('');
    const [printing, setPrinting] = useState(false);
    const [exporting, setExporting] = useState(false);
    const categories = useMemo(() => [...new Set(assets.map(asset => asset.category).filter(Boolean))].sort(), [assets]);
    const selectedCategory = categories.includes(category) ? category : '';
    const categoryAssets = useMemo(() => assets.filter(asset => !selectedCategory || asset.category === selectedCategory), [assets, selectedCategory]);
    const selectedAssetId = categoryAssets.some(asset => asset.id === assetId) ? assetId : '';
    const scopedAssets = useMemo(() => categoryAssets.filter(asset => !selectedAssetId || asset.id === selectedAssetId), [categoryAssets, selectedAssetId]);
    const statuses = useMemo(() => [...new Set(scopedAssets.map(coreStatus))].sort(), [scopedAssets]);
    const selectedStatus = statuses.some(value => value === status) ? status : '';
    const visible = useMemo(() => filterCoreAssets(scopedAssets, '', selectedStatus, search), [scopedAssets, selectedStatus, search]);
    const holder = (asset: ITAsset) => personName(employees.find(e => e.id === asset.employee_id) || asset.employees) || t('Unassigned');
    const assigned = assets.filter(a => coreStatus(a) === 'Assigned').length;
    const available = assets.filter(a => coreStatus(a) === 'In Stock').length;
    const repair = assets.filter(a => a.status === 'maintenance').length;
    const retired = assets.filter(a => a.status === 'retired').length;
    const totals = assets.reduce<Record<string, number>>((values, a) => {
        const currency = a.price_currency || 'USD';
        values[currency] = (values[currency] || 0) + Number(a.price || 0);
        return values;
    }, {});
    const amount = (value: number, currency: string) => {
        try { return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value); }
        catch { return formatMoney({ [currency]: value }); }
    };
    const money = (a: ITAsset) => amount(Number(a.price || 0), a.price_currency || 'USD');
    const totalValue = Object.entries(totals).map(([currency, value]) => amount(value, currency)).join(' · ') || amount(0, 'USD');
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
                title: t('Asset Handover Receipt'), organization: asset.branches?.name || 'AssetCore', period: assignment?.date || '—',
                labels: { filters: t('Details'), summary: t('Asset Handover Receipt'), period: t('Handover Date'), generated: t('Generated'), noRecords: t('No records found') },
                generatedAt: new Date().toLocaleString('en-GB', { timeZone: 'Asia/Phnom_Penh' }),
                filters: [], cards: [], overview: [],
                details: [{ sheet: 'Handover Receipt', title: t('Asset Handover Receipt'), columns: [t('Field'), t('Details')], rows: [
                    [t('Asset Tag'), asset.asset_tag || '—'], [t('Category'), asset.category || '—'],
                    [t('Brand & Model'), coreModel(asset)],
                    [t('Specifications'), asset.specs || '—'], [t('Serial Number'), asset.serial_number || '—'],
                    ['IMEI', asset.imei || '—'], [t('Phone Number'), asset.phone_number || '—'],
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
    return <section className="asset-core" aria-label="AssetCore">
        <header className="core-header">
            <div className="core-brand"><div><h1>AssetCore</h1><p>{t('Company IT & Equipment Register')}</p></div></div>
            <div className="core-actions">
                <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild><button className="inline-flex h-10 items-center gap-2 rounded-lg border border-input bg-card px-3 text-xs font-medium hover:bg-muted disabled:opacity-50" type="button" disabled={loading || exporting}><i className="ri-download-2-line" aria-hidden="true" />{t('Export')}<i className="ri-arrow-down-s-line" aria-hidden="true" /></button></DropdownMenuTrigger>
                    <DropdownMenuContent data-asset-popup="" align="end">
                        <DropdownMenuLabel>{t('Export Data')}</DropdownMenuLabel>
                        <DropdownMenuItem onSelect={() => void download('xlsx')}><i className="ri-file-excel-line text-emerald-700" aria-hidden="true" />{t('Export as Excel')}</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => void download('csv')}><i className="ri-file-text-line text-blue-600" aria-hidden="true" />{t('Export as CSV')}</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
                {canManage && <button className="core-button core-primary" type="button" disabled={loading} onClick={onAdd}><i className="ri-add-line" aria-hidden="true" />{t('Add Asset')}</button>}
            </div>
        </header>
        <div className="core-summary" aria-busy={loading}>
            {[
                { title: 'TOTAL ASSETS', value: assets.length, unit: 'items', caption: `${t('Total Value')}: ${totalValue}`, icon: 'ri-stack-line', tone: 'purple' },
                { title: 'ASSIGNED', value: assigned, unit: `${assets.length ? Math.round(assigned / assets.length * 100) : 0}%`, caption: t('Active with staff'), icon: 'ri-user-follow-line', tone: 'green' },
                { title: 'IN STOCK', value: available, unit: 'ready', caption: t('Unassigned in IT stock'), icon: 'ri-archive-line', tone: 'blue' },
                { title: 'REPAIR / RETIRED', value: repair + retired, unit: 'attention', caption: t('{{repair}} in repair, {{retired}} retired', { repair, retired }), icon: 'ri-tools-line', tone: 'amber' },
            ].map(card => <div key={card.title} className={`core-card core-${card.tone}`}>
                <div><h2>{t(card.title)}</h2>{loading ? <Skeleton className="my-3 h-9 w-24" /> : <p className="core-number">{card.value}<span>{t(card.unit)}</span></p>}<p className="core-caption">{card.caption}</p></div>
                <span className="core-card-icon"><i className={card.icon} aria-hidden="true" /></span>
            </div>)}
        </div>
        <div className="core-filter-panel">
            <div className="core-filter-controls">
                <div className="core-filter-field"><span>{t('Asset')}</span>
                    <AssetSelect aria-label={t('Asset')} value={selectedAssetId} disabled={loading} onChange={event => { setAssetId(event.target.value); setStatus(''); }} className="core-filter-select">
                        <option value="">{t('All Assets')}</option>
                        {categoryAssets.map(asset => <option key={asset.id} value={asset.id}>{coreModel(asset)} · {asset.asset_tag || asset.serial_number || asset.id}</option>)}
                    </AssetSelect>
                </div>
                <div className="core-filter-field"><span>{t('Category')}</span>
                    <AssetSelect aria-label={t('Category')} value={selectedCategory} disabled={loading} onChange={event => { setCategory(event.target.value); setAssetId(''); setStatus(''); }} className="core-filter-select">
                        <option value="">{t('All Categories')}</option>
                        {categories.map(name => <option key={name} value={name}>{name}</option>)}
                    </AssetSelect>
                </div>
                <AssetBusinessUnitSelect className="core-filter-select" labelClassName="core-filter-label" onChange={reset} />
                <div className="core-filter-field"><span>{t('Status')}</span>
                    <AssetSelect aria-label={t('Status')} value={selectedStatus} disabled={loading} onChange={event => setStatus(event.target.value)} className="core-filter-select"><option value="">{t('Status: All')}</option>{statuses.map(value => <option key={value} value={value}>{t(value)}</option>)}</AssetSelect>
                </div>
            </div>
            <div className="core-filter-row"><div className="core-search"><i className="ri-search-line" aria-hidden="true" /><input aria-label={t('Search assets')} placeholder={t('Search by Asset Tag (IT-LAP-001), Brand/Model, Serial/IMEI/Phone #')} value={search} onChange={e => setSearch(e.target.value)} /></div>
                {hasFilters && <button className="core-button shrink-0" type="button" aria-label={t('Clear filters')} title={t('Clear filters')} onClick={event => {
                    clearFilters();
                    event.currentTarget.parentElement?.querySelector('input')?.focus();
                }}><i className="ri-close-line" aria-hidden="true" />{t('Clear')}</button>}
            </div>
        </div>
        <div className="core-register">
            <div className="core-register-heading"><div><h2>{t('Asset Register')}</h2><span aria-live="polite">{visible.length} {t('of')} {assets.length}</span></div><p>{t('Click Assign / Return to update custodian or Receipt for handover sheet.')}</p></div>
            <div className="core-table-scroll"><table aria-label={t('Asset Register')}><thead><tr>{['ASSET TAG', 'CATEGORY', 'BRAND & MODEL', 'SERIAL / IMEI / PHONE #', 'ASSIGNED TO', 'STATUS', 'PURCHASE & COST', 'ACTIONS'].map(h => <th key={h}>{t(h)}</th>)}</tr></thead>
                <tbody aria-busy={loading}>{loading ? [0,1,2].map(i => <tr key={i} aria-hidden="true">{Array.from({length:8}, (_,j) => <td key={j}><Skeleton className="h-6 w-24" /></td>)}</tr>) : visible.map(a => {
                    const state = coreStatus(a); const employee = employees.find(e => e.id === a.employee_id);
                    const categoryLabel = CORE_CATEGORIES.find(c => c.key === coreCategory(a));
                    return <tr key={a.id}><td><code className="core-tag">{a.asset_tag || '—'}</code></td><td><span className={`core-category core-category-${coreCategory(a)}`}><i className={categoryLabel?.icon || 'ri-box-3-line'} aria-hidden="true" />{a.category || '—'}</span></td>
                        <td><strong>{coreModel(a)}</strong><small>{a.specs || a.description || '—'}</small></td>
                        <td className="core-identifiers">{a.serial_number && <p>SN: {a.serial_number}</p>}{a.imei && <p>IMEI: {a.imei}</p>}{a.phone_number && <p>{a.phone_number}</p>}{!a.serial_number && !a.imei && !a.phone_number && '—'}</td>
                        <td>{a.employee_id ? <><strong>{holder(a)}</strong><small>{employee?.department || a.employees?.department || '—'}</small></> : <em>{t('Unassigned')}</em>}</td>
                        <td><span className={`core-state core-state-${state.toLowerCase().replaceAll(' ', '-')}`}><b aria-hidden="true" />{t(state)}</span></td>
                        <td><strong>{money(a)}</strong><small>{a.purchase_date?.slice(0,10) || '—'}</small></td>
                        <td><div className="core-row-actions"><DropdownMenu modal={false}>
                            <DropdownMenuTrigger asChild><button type="button" aria-label={`${t('Actions')}: ${a.asset_tag || a.name}`} title={t('Actions')}><i className="ri-more-2-fill" aria-hidden="true" /></button></DropdownMenuTrigger>
                            <DropdownMenuContent data-asset-popup="" align="end">
                                {canManage && <DropdownMenuItem disabled={a.status === 'retired' || a.status === 'maintenance'} onSelect={() => onAssign?.(a)}><i className="ri-user-shared-line" aria-hidden="true" />{t(a.employee_id ? 'Reassign / Return' : 'Assign')}</DropdownMenuItem>}
                                <DropdownMenuItem disabled={printing} onSelect={() => void receipt(a)}><i className="ri-file-text-line" aria-hidden="true" />{t('Receipt')}</DropdownMenuItem>
                                {canManage && <><DropdownMenuItem onSelect={() => onEdit?.(a)}><i className="ri-pencil-line" aria-hidden="true" />{t('Edit')}</DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem className="text-destructive focus:text-destructive" disabled={!!a.employee_id} onSelect={() => onDelete?.(a)}><i className="ri-delete-bin-line" aria-hidden="true" />{t('Delete')}</DropdownMenuItem></>}
                            </DropdownMenuContent>
                        </DropdownMenu>
                        </div></td></tr>;
                })}{!loading && !visible.length && <tr><td colSpan={8} className="core-empty">{t('No matching assets found')}</td></tr>}</tbody></table></div>
        </div>
    </section>;
}
