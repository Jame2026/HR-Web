import { AssetSearchClear } from '@/features/it-assets-tools/it/components/shared/AssetSearchClear';
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import { memo, useState, useEffect, useMemo } from 'react';
import type { AssetsFilterBarProps } from './assetsFilterBarTypes';
import { AssetBulkActionMenu } from './AssetBulkActionMenu';
import { AssetExportMenu } from './AssetExportMenu';
import { AssetDateRangeFilter } from './AssetDateRangeFilter';
import { AssetFilterDropdown } from './AssetFilterDropdown';
import { AssetSelect } from '../shared/AssetSelect';
import { assetStatusOptions } from '../../assetStatuses';
import { useAssetFilterCatalogs } from '../../hooks/useAssetFilterCatalogs';

export type { AssetsFilterBarProps };

export const AssetsFilterBar = memo(function AssetsFilterBar({
    canManage = false,
    assetSearch,
    setAssetSearch,
    assetTypeFilter,
    setAssetTypeFilter,
    assetStatusFilter,
    setAssetStatusFilter,
    assetConditionFilter = 'all',
    setAssetConditionFilter,
    canViewAllBranches = false,
    assetBranchFilter,
    setAssetBranchFilter,
    dateRangeLabel = '01/01/2026 - 31/12/2026',
    setDateRangeLabel,
    branches,
    assetViewMode,
    setAssetViewMode,
    assets = [],
    categoryNames = [],
    statusDefinitions,
    selectedAssetIds = [],
    onSelectAll,
    onClearSelection,
    onBulkDelete,
    onExport,
    onImport,
}: AssetsFilterBarProps) {
    const $ui = useAppUiText();
    const { conditions: conditionNames } = useAssetFilterCatalogs();
    const statusOptions = useMemo(() => assetStatusOptions(assets, statusDefinitions), [assets, statusDefinitions]);
    useEffect(() => {
        if (statusDefinitions?.length && assetStatusFilter !== 'all' && !statusOptions.some(option => option.value === assetStatusFilter))
            setAssetStatusFilter('all');
    }, [assetStatusFilter, setAssetStatusFilter, statusDefinitions, statusOptions]);
    const [searchInput, setSearchInput] = useState(assetSearch);

    // Synchronize local search input with prop
    useEffect(() => {
        setSearchInput(assetSearch);
    }, [assetSearch]);

    const handleSearchSubmit = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        setAssetSearch(searchInput);
    };

    return (
        <div className="space-y-2 select-none">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                {/* Search input can shrink without squeezing or clipping its action button. */}
                <form
                    onSubmit={handleSearchSubmit}
                    role="search"
                    aria-label={$ui('Search assets')}
                    className="relative w-full sm:max-w-sm"
                >
                    <input
                        type="text"
                        value={searchInput}
                        onChange={(e) => {
                            setSearchInput(e.target.value);
                            setAssetSearch(e.target.value);
                        }}
                        placeholder={$ui('Search...')}
                        aria-label={$ui('Search assets')}
                        className="h-10 w-full !rounded-lg border border-input bg-muted/40 px-3 pr-20 text-sm focus:border-primary focus:outline-none"
                    />
                    {searchInput ? (
                        <AssetSearchClear
                            onClear={() => {
                                setSearchInput('');
                                setAssetSearch('');
                            }}
                            className="absolute right-1 top-1/2 -translate-y-1/2"
                        />
                    ) : (
                    <button
                        type="submit"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                        aria-label={$ui('Search')}
                        title={$ui('Search')}
                    >
                        <i className="ri-search-line" aria-hidden="true" />
                    </button>
                    )}
                </form>

                {/* Right Toolbar Action Buttons */}
                <div className="asset-directory-tools flex items-center gap-2 flex-wrap">
                    <AssetSelect
                        aria-label={$ui('Business Unit (BU)')}
                        value={assetBranchFilter}
                        onChange={(event) => setAssetBranchFilter(event.target.value)}
                        disabled={!canViewAllBranches && branches.length < 2}
                        className="w-full sm:w-56 [&_.asset-select-trigger]:!rounded-lg"
                    >
                        {canViewAllBranches
                            ? <option value="all">{$ui('All Business Units (BU)')}</option>
                            : <option value="all" disabled>{$ui('Select Business Unit (BU)')}</option>}
                        {branches.map((branch) => (
                            <option key={branch.id} value={branch.id}>{branch.name}</option>
                        ))}
                    </AssetSelect>
                    <AssetBulkActionMenu
                        selectedAssetIds={selectedAssetIds}
                        onSelectAll={onSelectAll}
                        onClearSelection={onClearSelection}
                        onBulkDelete={canManage ? onBulkDelete : undefined}
                    />

                    {/* Cloud Upload / Import Button */}
                    {canManage && (
                        <button
                            type="button"
                            onClick={onImport}
                            title={$ui('Import Assets (CSV / Excel)')}
                            className="w-7 h-7 rounded-lg border border-primary/30 bg-white hover:bg-primary/5 text-primary flex items-center justify-center transition-all shadow-none cursor-pointer"
                        >
                            <i className="ri-upload-2-line" aria-hidden="true" />
                            {$ui("Import")}
                        </button>
                    )}

                    <AssetExportMenu onExport={onExport} />

                    <AssetDateRangeFilter dateRangeLabel={dateRangeLabel} setDateRangeLabel={setDateRangeLabel} />

                    <AssetFilterDropdown
                        statusOptions={statusOptions}
                        assetTypeFilter={assetTypeFilter}
                        setAssetTypeFilter={setAssetTypeFilter}
                        assetStatusFilter={assetStatusFilter}
                        setAssetStatusFilter={setAssetStatusFilter}
                        assetConditionFilter={assetConditionFilter}
                        setAssetConditionFilter={setAssetConditionFilter}
                        conditions={[
                            ...new Set([...conditionNames, ...assets.flatMap((asset) => (asset.condition ? [asset.condition] : []))]),
                        ].sort()}
                        categories={[
                            ...new Set([...categoryNames, ...assets.map((asset) => asset.category || asset.type)].filter(Boolean)),
                        ].sort()}
                    />
                    <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                        {(['table', 'cards'] as const).map((mode) => (
                            <button
                                key={mode}
                                type="button"
                                aria-label={$ui(mode === 'table' ? 'Table view' : 'Card view')}
                                aria-pressed={assetViewMode === mode}
                                onClick={() => setAssetViewMode(mode)}
                                className={`grid size-8 place-items-center rounded-lg ${assetViewMode === mode ? 'bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                            >
                                <i className={mode === 'table' ? 'ri-table-line' : 'ri-layout-grid-line'} aria-hidden="true" />
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
});
