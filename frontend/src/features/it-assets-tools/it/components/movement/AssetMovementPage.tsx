import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useUiText } from '@/hooks/useUiText';
import type { AssetBatchAssignment, AssetBatchReturn, AssetHistoryEvent, Branch, Employee, ITAsset } from '../../types';
import { buildAssetMovements, type AssetMovement } from './assetMovement';
import { AssetMovementCard, type MovementAction } from './AssetMovementCard';
import { AssetMovementDialog } from './AssetMovementDialog';
import { AssetSelect } from '../shared/AssetSelect';
import { personName } from '../assignments/assignmentRecords';
import { useAssetDetail } from '../../hooks/useAssetDetail';
import { AssetMovementTable } from './AssetMovementTable';

const PAGE_SIZE = 10;

export interface AssetMovementPageProps {
    assets: ITAsset[]; history: AssetHistoryEvent[]; employees: Employee[]; branches: Branch[];
    canManage: boolean;
    onSaveBatch: (mode: 'assign' | 'return', body: AssetBatchAssignment | AssetBatchReturn) => Promise<boolean>;
    onChanged: () => Promise<void>;
}

export function AssetMovementPage({ assets, history, employees, branches, canManage, onSaveBatch, onChanged }: AssetMovementPageProps) {
    const $ui = useUiText();
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('all');
    const [page, setPage] = useState(1);
    const [action, setAction] = useState<{ assetId: string; mode: MovementAction } | null>(null);
    const detail = useAssetDetail('movement');
    const [, setParams] = useSearchParams();
    const handleAction = (mode: MovementAction, row: AssetMovement) => {
        if (mode !== 'plan' && mode !== 'return') {
            setAction({ assetId: row.asset.id, mode });
            return;
        }
        setParams((current) => {
            const next = new URLSearchParams(current);
            next.set('tab', 'assignments');
            next.set('action', mode === 'return' ? 'return' : 'assign');
            next.set('form', mode === 'return' ? 'return' : 'assign');
            for (const key of ['detail', 'record', 'assetId', 'assetIds']) next.delete(key);
            if (mode === 'return' || (!row.asset.employee_id && row.asset.status === 'inventory')) next.set('assetIds', row.asset.id);
            return next;
        });
    };
    const movements = useMemo(() => buildAssetMovements(assets, history, employees), [assets, history, employees]);
    const query = search.trim().toLowerCase();
    const filtered = movements.filter(({ asset, cycles, pending }) =>
        (!query || [asset.branch_model, asset.name, asset.asset_tag, asset.serial_number, asset.category,
            asset.site, personName(asset.employees), pending?.metadata?.employee_name,
            ...cycles.flatMap(({ assignment }) => [assignment.employeeName, assignment.employeeCode])]
            .some((value) => value?.toLowerCase().includes(query))) &&
        (filter === 'all' || (filter === 'assigned' && !!asset.employee_id) ||
            (filter === 'available' && !asset.employee_id && asset.status === 'inventory') ||
            (filter === 'pending' && !!pending)));
    const count = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(page, count);
    const selected = action ? movements.find(({ asset }) => asset.id === action.assetId) : null;
    const viewed = movements.find(({ asset }) => asset.id === detail.id);
    const dialog = selected && action && canManage && <AssetMovementDialog key={`${selected.asset.id}:${action.mode}`} mode={action.mode}
        movement={selected} employees={employees} onSaveBatch={onSaveBatch} onChanged={onChanged} onClose={() => setAction(null)} />;
    if (viewed) return <section className="min-w-0 space-y-6">
        <header className="flex items-center justify-between gap-3 border-b border-border pb-3">
            <h1 className="!text-xl !font-normal tracking-tight sm:!text-2xl">{$ui('View Asset Movement Detail')}</h1>
            <button type="button" onClick={detail.close} className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-input bg-card px-4 py-2 text-sm font-medium shadow-sm hover:bg-accent">
                <i className="ri-arrow-left-line" aria-hidden="true" />{$ui('Back')}
            </button>
        </header>
        <AssetMovementCard key={viewed.asset.id} movement={viewed} branchName={branches.find((branch) => branch.id === viewed.asset.branch_id)?.name}
            canManage={canManage} onAction={handleAction} />
        {dialog}
    </section>;
    return <section className="min-w-0 space-y-5">
        <header><h1 className="asset-directory-heading">{$ui('Asset Movement')}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{$ui('Track each asset from registration through every holder and its next recipient.')}</p></header>
        <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
            <div className="relative min-w-0 flex-1 basis-64"><i className="ri-search-line absolute left-3 top-3 text-muted-foreground" aria-hidden="true" />
                <input aria-label={$ui('Search asset movements')} value={search}
                    onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                    placeholder={$ui('Search asset, tag, serial number or employee...')}
                    className="h-10 w-full !rounded-lg border border-input bg-background pl-9 pr-4 text-sm" /></div>
            <AssetSelect aria-label={$ui('Movement status')} value={filter} className="w-48 [&_.asset-select-trigger]:!rounded-lg"
                onChange={(event) => { setFilter(event.target.value); setPage(1); }}>
                <option value="all">{$ui('All assets')}</option><option value="assigned">{$ui('Assigned')}</option>
                <option value="available">{$ui('Available')}</option><option value="pending">{$ui('Pending handover')}</option>
            </AssetSelect>
            <p className="text-sm text-muted-foreground" aria-live="polite">{$ui(filtered.length === 1 ? '1 asset' : '{{value0}} assets', { value0: filtered.length })}</p>
            {(search || filter !== 'all') && <button type="button"
                onClick={() => { setSearch(''); setFilter('all'); setPage(1); }}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 !rounded-lg border border-input px-3 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <i className="ri-close-line" aria-hidden="true" />{$ui('Clear')}
            </button>}
        </div>
        {!!filtered.length && <AssetMovementTable movements={filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)}
            offset={(currentPage - 1) * PAGE_SIZE} branches={branches} onView={detail.open} />}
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
    </section>;
}
