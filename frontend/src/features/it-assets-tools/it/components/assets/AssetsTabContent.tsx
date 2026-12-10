import type { latestAssetLifecycleDates } from "../assignments/assignmentRecords";
import { inventoryRequestForAsset } from '../../inventoryRequests';
import type { AssetWorkflowRequest } from '../assignments/workflowTypes';
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import { memo, useEffect, useState } from 'react';
import type { AssetSort } from '../../inventoryFilters';
import type { ITAsset } from '../../types';
import { AssetCard } from './AssetCard';
import { AssetsTableView } from './AssetsTableView';

interface AssetsTabContentProps {
    assets: ITAsset[];
    lifecycleDates?: ReturnType<typeof latestAssetLifecycleDates>;
    requests?: AssetWorkflowRequest[];
    onOpenRequest?: (id: string) => void;
    viewMode: 'table' | 'cards';
    canManage: boolean;
    onOpenAssetModal: () => void;
    onViewAsset: (id: string) => void;
    onEditAsset: (asset: ITAsset) => void;
    onRequestRepair?: (asset: ITAsset) => void;
    onDeleteAsset: (asset: ITAsset) => void;
    selectedAssetIds?: string[];
    onToggleSelect?: (id: string) => void;
    /** Toggles the given ids (the current page). */
    onToggleSelectAll?: (ids: string[]) => void;
    sort?: AssetSort;
    onSortChange?: (sort: AssetSort) => void;
    /** Changes when filters change, sending the list back to page 1. */
    pageResetKey?: string;
}

const PAGE_SIZES = [25, 50, 100];

export const AssetsTabContent = memo(function AssetsTabContent({
    assets,
    lifecycleDates,
    requests = [],
    onOpenRequest,
    viewMode,
    canManage,
    onOpenAssetModal,
    onViewAsset,
    onEditAsset,
    onRequestRepair,
    onDeleteAsset,
    selectedAssetIds = [],
    onToggleSelect,
    onToggleSelectAll,
    sort,
    onSortChange,
    pageResetKey,
}: AssetsTabContentProps) {
    const $ui = useAppUiText();
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
    useEffect(() => setPage(1), [pageResetKey, sort, pageSize]);
    const pageCount = Math.max(1, Math.ceil(assets.length / pageSize));
    // Clamp after deletes or reloads instead of jumping back to page 1.
    const currentPage = Math.min(page, pageCount);
    const offset = (currentPage - 1) * pageSize;
    const pageAssets = assets.slice(offset, offset + pageSize);
    return (
        <div>
            {viewMode === 'table' ? (
                <AssetsTableView
                    assets={pageAssets}
                    rowOffset={offset}
                    sort={sort}
                    onSortChange={onSortChange}
                    lifecycleDates={lifecycleDates}
                    canManage={canManage}
                    onView={onViewAsset}
                    onEdit={onEditAsset}
                    onRequestRepair={onRequestRepair}
                    onDelete={onDeleteAsset}
                    selectedAssetIds={selectedAssetIds}
                    onToggleSelect={onToggleSelect}
                    onToggleSelectAll={onToggleSelectAll ? () => onToggleSelectAll(pageAssets.map((asset) => asset.id)) : undefined}
                />
            ) : assets.length === 0 ? (
                <div className="text-center p-8">
                    <div className="w-12 h-12 bg-muted text-muted-foreground rounded-lg flex items-center justify-center text-2xl mx-auto mb-2.5">
                        <i className="ri-macbook-line" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">{$ui('No IT Assets Found')}</h3>
                    <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                        {$ui('No hardware devices match your filter criteria.')}
                    </p>
                    {canManage && (
                        <button
                            onClick={onOpenAssetModal}
                            className="mt-3 px-3.5 py-1.5 bg-primary text-primary-foreground text-xs font-semibold rounded-lg shadow-2xs hover:bg-[#1E2E5D] transition-all cursor-pointer"
                        >
                            {$ui('+ Register New Asset')}
                        </button>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 p-5">
                    {pageAssets.map((a) => (
                        <AssetCard
                            key={a.id}
                            asset={a}
                            request={inventoryRequestForAsset(a, requests)}
                            onOpenRequest={onOpenRequest}
                            canManage={canManage}
                            onView={onViewAsset}
                            onEdit={onEditAsset}
                            onRequestRepair={onRequestRepair}
                            onDelete={onDeleteAsset}
                        />
                    ))}
                </div>
            )}
            {assets.length > PAGE_SIZES[0] && (
                <nav
                    aria-label={$ui('Asset register pagination')}
                    className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-sm"
                >
                    <p className="text-muted-foreground tabular-nums">
                        {offset + 1}–{Math.min(offset + pageSize, assets.length)} / {assets.length}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                        <label htmlFor="asset-register-page-size" className="text-muted-foreground">
                            {$ui('Rows per page')}
                        </label>
                        <select
                            id="asset-register-page-size"
                            value={pageSize}
                            onChange={(event) => setPageSize(Number(event.target.value))}
                            className="h-9 w-20 rounded-lg border border-input bg-white px-2 text-sm"
                        >
                            {PAGE_SIZES.map((size) => (
                                <option key={size} value={size}>
                                    {size}
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            aria-label={$ui('Previous')}
                            disabled={currentPage === 1}
                            onClick={() => setPage(currentPage - 1)}
                            className="h-9 w-9 rounded-lg border border-input disabled:opacity-40"
                        >
                            <i className="ri-arrow-left-s-line" aria-hidden="true" />
                        </button>
                        <span className="tabular-nums">
                            {currentPage} / {pageCount}
                        </span>
                        <button
                            type="button"
                            aria-label={$ui('Next')}
                            disabled={currentPage === pageCount}
                            onClick={() => setPage(currentPage + 1)}
                            className="h-9 w-9 rounded-lg border border-input disabled:opacity-40"
                        >
                            <i className="ri-arrow-right-s-line" aria-hidden="true" />
                        </button>
                    </div>
                </nav>
            )}
        </div>
    );
});
