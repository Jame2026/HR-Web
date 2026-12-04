import { useMemo, useState, type ReactNode } from 'react';
import { api } from '@/shared/lib/apiClient';
import { confirmAction } from '@/shared/components/ui/confirmation';
import { toast } from '@/components/Toast';
import { useUiText } from '@/hooks/useUiText';
import type { AssetBatchAssignment, AssetBatchReturn, AssetHistoryEvent, Branch, Employee, ITAsset, AssetStatusDefinition } from '../../types';
import { assetStatusOptions, matchesAssetStatus } from '../../assetStatuses';
import { buildAssetMovements } from './assetMovement';
import { AssetMovementCard } from './AssetMovementCard';
import { AssetMovementDialog } from './AssetMovementDialog';
import { AssetSelect } from '../shared/AssetSelect';
import { AssetBusinessUnitSelect } from '../shared/AssetBusinessUnitSelect';
import { AssetSearchClear } from '../shared/AssetSearchClear';
import { personName } from '../assignments/assignmentRecords';
import { useAssetDetail } from '../../hooks/useAssetDetail';
import { AssetMovementTable } from './AssetMovementTable';
import { useAssetRowSelection } from '../../hooks/useAssetRowSelection';
import { DeleteAssetsDialog } from '../modals/DeleteAssetsDialog';
import { AssetChangeStatusForm } from './AssetChangeStatusForm';
import { AssetStatusSettingsPage } from './AssetStatusSettingsPage';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/components/ui/dropdown-menu';

const PAGE_SIZE = 10;

export interface AssetMovementPageProps {
    assets: ITAsset[]; history: AssetHistoryEvent[]; employees: Employee[]; branches: Branch[];
    canManage: boolean;
    onDeleteAsset: (asset: ITAsset) => Promise<boolean>;
    onSaveBatch: (mode: 'assign' | 'return', body: AssetBatchAssignment | AssetBatchReturn) => Promise<boolean>;
    onChanged: () => Promise<void>;
    /** Business Unit settings (shown as a tab in Change Status Setting). */
    businessUnitSettings?: ReactNode;
    /** Assets moved out of the selected BU by Change Status; listed with their current BU and site. */
    movedOutAssets?: ITAsset[];
    statusDefinitions?: AssetStatusDefinition[];
}

export function AssetMovementPage({
    assets: viewAssets, history, employees, branches, canManage, onSaveBatch, onDeleteAsset,
    onChanged, businessUnitSettings, movedOutAssets = [], statusDefinitions,
}: AssetMovementPageProps) {
    const $ui = useUiText();
    // `assets` is every BU's assets in the All Business Units view, else the selected BU's. The selected BU
    // also lists assets it transferred out, so its old records stay visible.
    const assets = useMemo(() => [...viewAssets, ...movedOutAssets], [viewAssets, movedOutAssets]);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('all');
    const statusOptions = useMemo(() => assetStatusOptions(assets, statusDefinitions), [assets, statusDefinitions]);
    const selectedStatus = filter === 'all' || statusOptions.some(option => option.value === filter) ? filter : 'all';
    const [page, setPage] = useState(1);
    // Only 'Cancel plan' is opened from a movement detail now.
    const [cancelPlanFor, setCancelPlanFor] = useState<string | null>(null);
    const [changeStatus, setChangeStatus] = useState(false);
    const [statusSettings, setStatusSettings] = useState(false);
    const [deleteTargets, setDeleteTargets] = useState<ITAsset[] | null>(null);
    const detail = useAssetDetail('movement');
    // Removes a Change Status record from the movement history (the asset stays where it is).
    const deleteStatusChange = async (eventId: string) => {
        if (!await confirmAction($ui('Delete this change status record? The asset will stay in its current business unit and site.'))) return;
        try {
            await api.delete(`/it/assets/status-changes/${encodeURIComponent(eventId)}`);
            toast($ui('Removed'), $ui('Change status record deleted.'), 'success');
            await onChanged();
        } catch (error) {
            toast($ui('Error'), error instanceof Error ? error.message : $ui('Could not delete the record.'), 'error');
        }
    };
    const movements = useMemo(() => buildAssetMovements(assets, history, employees), [assets, history, employees]);
    const query = search.trim().toLowerCase();
    const filtered = movements.filter(({ asset, cycles, pending }) =>
        (!query || [asset.branch_model, asset.name, asset.asset_tag, asset.serial_number, asset.category,
            asset.site, personName(asset.employees), pending?.metadata?.employee_name,
            ...cycles.flatMap(({ assignment }) => [assignment.employeeName, assignment.employeeCode])]
            .some((value) => value?.toLowerCase().includes(query))) &&
        (selectedStatus === 'all' || matchesAssetStatus(asset, selectedStatus)));
    const deletable = filtered.filter(({ asset }) => !asset.employee_id).map(({ asset }) => asset);
    const selection = useAssetRowSelection(deletable);
    const count = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(page, count);
    const selected = cancelPlanFor ? movements.find(({ asset }) => asset.id === cancelPlanFor) : null;
    const viewed = movements.find(({ asset }) => asset.id === detail.id);
    const dialog = selected && canManage && <AssetMovementDialog key={`${selected.asset.id}:cancel`} mode="cancel"
        movement={selected} employees={employees} onSaveBatch={onSaveBatch} onChanged={onChanged} onClose={() => setCancelPlanFor(null)} />;
    if (canManage && statusSettings) return <AssetStatusSettingsPage canManage={canManage} businessUnitSettings={businessUnitSettings} onBack={() => setStatusSettings(false)} />;
    if (canManage && changeStatus) return <AssetChangeStatusForm assets={assets} branches={branches}
        onClose={() => setChangeStatus(false)} onSaved={onChanged} />;
    if (viewed) return <section className="min-w-0 space-y-6">
        <header className="flex items-center justify-between gap-3 border-b border-border pb-3">
            <h1 className="!text-xl !font-normal tracking-tight sm:!text-2xl">{$ui('View Asset Movement Detail')}</h1>
            <button type="button" onClick={detail.close} className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-input bg-card px-4 py-2 text-sm font-medium shadow-sm hover:bg-accent">
                <i className="ri-arrow-left-line" aria-hidden="true" />{$ui('Back')}
            </button>
        </header>
        <AssetMovementCard key={viewed.asset.id} movement={viewed} branchName={branches.find((branch) => branch.id === viewed.asset.branch_id)?.name}
            canManage={canManage} onCancelPlan={(row) => setCancelPlanFor(row.asset.id)} onDeleteStatusChange={deleteStatusChange} />
        {dialog}
    </section>;
    return <section className="min-w-0 space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="asset-directory-heading">{$ui('Asset Movement')}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{$ui('Track each asset from registration through every holder and its next recipient.')}</p></div>
            {canManage && <div className="flex shrink-0 items-center gap-2">
                <button type="button" onClick={() => setChangeStatus(true)} className="asset-directory-create bg-primary text-primary-foreground">
                    <i className="ri-add-line" aria-hidden="true" />{$ui('Change Status')}</button>
                {/* Same ⋯ menu as Register Asset: opens the Change Status Setting page. */}
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button type="button" aria-label={$ui('More options')} className="grid size-10 place-items-center rounded-lg border border-input bg-card text-foreground shadow-sm hover:bg-muted">
                            <i className="ri-more-fill" aria-hidden="true" />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent data-asset-popup="" align="end">
                        <DropdownMenuItem onSelect={() => setStatusSettings(true)}>
                            <i className="ri-settings-3-line" aria-hidden="true" />{$ui('Setting')}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>}</header>
        <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
            <div className="relative w-full sm:max-w-sm">
                <input aria-label={$ui('Search asset movements')} value={search}
                    onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                    placeholder={$ui('Search...')}
                    className="h-10 w-full !rounded-lg border border-input bg-muted/40 px-3 pr-20 text-sm focus:border-primary focus:outline-none" />
                {(search || filter !== 'all') ? <AssetSearchClear className="absolute right-1 top-1/2 -translate-y-1/2"
                    onClear={() => { setSearch(''); setFilter('all'); setPage(1); }} />
                    : <i className="ri-search-line absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />}
            </div>
            <div className="flex flex-wrap items-center gap-3">
            {canManage && selection.ids.length > 0 && <>
                <span className="text-xs text-muted-foreground" aria-live="polite">{$ui('{{count}} selected', { count: selection.ids.length })}</span>
                <button type="button" onClick={() => setDeleteTargets(deletable.filter((asset) => selection.ids.includes(asset.id)))}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-destructive px-3 text-sm font-medium text-destructive hover:bg-destructive/10">
                    <i className="ri-delete-bin-line" aria-hidden="true" />{$ui('Delete')}
                </button>
            </>}
            <AssetBusinessUnitSelect className="w-56" onChange={() => { setPage(1); detail.close(); }} />
            <AssetSelect aria-label={$ui('Asset Status')} value={selectedStatus} className="w-48 [&_.asset-select-trigger]:!rounded-lg"
                onChange={(event) => { setFilter(event.target.value); setPage(1); }}>
                <option value="all">{$ui('All Statuses')}</option>
                {statusOptions.map(option => <option key={option.value} value={option.value}>{$ui(option.label)}</option>)}
            </AssetSelect>
            <p className="text-sm text-muted-foreground" aria-live="polite">{$ui(filtered.length === 1 ? '1 asset' : '{{value0}} assets', { value0: filtered.length })}</p>
            </div>
        </div>
        {!!filtered.length && <AssetMovementTable movements={filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)}
            offset={(currentPage - 1) * PAGE_SIZE} branches={branches} onView={detail.open}
            selection={canManage ? { ids: selection.ids, toggle: selection.toggle, checked: selection.checked,
                toggleAll: selection.toggleAll, disabled: !deletable.length } : undefined} />}
        {!filtered.length && <div className="px-5 py-12 text-center">
            <i className="ri-route-line text-3xl text-muted-foreground" aria-hidden="true" />
            <p className="mt-3 text-sm">{$ui(assets.length ? 'No matching assets found' : 'No registered assets yet')}</p>
        </div>}
        {filtered.length > PAGE_SIZE && <nav aria-label={$ui('Asset movement pagination')} className="flex items-center justify-between gap-3 border-t border-border p-4 lg:pr-20">
            <button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="rounded-lg border border-input px-3 py-2 text-sm disabled:opacity-40">{$ui('Previous')}</button>
            <span className="text-sm text-muted-foreground">{$ui('Page {{value0}} of {{value1}}', { value0: currentPage, value1: count })}</span>
            <button disabled={currentPage === count} onClick={() => setPage(currentPage + 1)} className="rounded-lg border border-input px-3 py-2 text-sm disabled:opacity-40">{$ui('Next')}</button>
        </nav>}
        </div>
        {dialog}
        {canManage && deleteTargets && <DeleteAssetsDialog assets={deleteTargets} onDelete={onDeleteAsset}
            onClose={() => setDeleteTargets(null)}
            onDeleted={() => selection.clear()} />}
    </section>;
}
