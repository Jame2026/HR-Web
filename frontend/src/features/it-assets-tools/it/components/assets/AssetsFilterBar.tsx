import { AssetSearchClear } from '@/features/it-assets-tools/it/components/shared/AssetSearchClear';
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import { memo, useState, useEffect } from 'react';
import type { AssetsFilterBarProps } from './assetsFilterBarTypes';
import { AssetBulkActionMenu } from './AssetBulkActionMenu';
import { AssetExportMenu } from './AssetExportMenu';
import { AssetDateRangeFilter } from './AssetDateRangeFilter';
import { AssetFilterDropdown } from './AssetFilterDropdown';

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
    assetBranchFilter,
    setAssetBranchFilter,
    dateRangeLabel = '01/01/2026 - 31/12/2026',
    setDateRangeLabel,
    branches,
    assets = [],
    selectedAssetIds = [],
    onSelectAll,
    onClearSelection,
    onBulkDelete,
    onExport,
    onImport,
}: AssetsFilterBarProps) {
    const $ui = useAppUiText();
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
        <div className="space-y-2 mb-4 select-none">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                {/* Search input can shrink without squeezing or clipping its action button. */}
                <form
                    onSubmit={handleSearchSubmit}
                    role="search"
                    aria-label={$ui('Search assets')}
                    className="asset-search"
                >
                    <input
                        type="text"
                        value={searchInput}
                        onChange={(e) => {
                            setSearchInput(e.target.value);
                            if (!e.target.value) setAssetSearch('');
                        }}
                        placeholder={$ui('Search assets...')}
                        aria-label={$ui('Search assets')}
                        className="asset-search-input"
                    />
                    {searchInput && (
                        <AssetSearchClear
                            onClear={() => {
                                setSearchInput('');
                                setAssetSearch('');
                            }}
                            className="asset-search-clear"
                        />
                    )}
                    <button
                        type="submit"
                        className="asset-search-submit"
                        aria-label={$ui('Search')}
                        title={$ui('Search')}
                    >
                        <i className="ri-search-line" aria-hidden="true" />
                    </button>
                </form>

                {/* Right Toolbar Action Buttons */}
                <div className="flex items-center gap-2 flex-wrap">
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
                            className="w-7 h-7 rounded-sm border border-primary/30 bg-white hover:bg-primary/5 text-primary flex items-center justify-center transition-all shadow-none cursor-pointer"
                        >
                            <i className="ri-upload-cloud-2-line text-xs" />
                        </button>
                    )}

                    <AssetExportMenu onExport={onExport} />

                    <AssetDateRangeFilter dateRangeLabel={dateRangeLabel} setDateRangeLabel={setDateRangeLabel} />

                    <AssetFilterDropdown
                        assetTypeFilter={assetTypeFilter}
                        setAssetTypeFilter={setAssetTypeFilter}
                        assetStatusFilter={assetStatusFilter}
                        setAssetStatusFilter={setAssetStatusFilter}
                        assetConditionFilter={assetConditionFilter}
                        setAssetConditionFilter={setAssetConditionFilter}
                        assetBranchFilter={assetBranchFilter}
                        setAssetBranchFilter={setAssetBranchFilter}
                        branches={branches}
                        conditions={[
                            ...new Set(assets.flatMap((asset) => (asset.condition ? [asset.condition] : []))),
                        ].sort()}
                        categories={[
                            ...new Set(assets.map((asset) => asset.category || asset.type).filter(Boolean)),
                        ].sort()}
                    />
                </div>
            </div>
        </div>
    );
});
