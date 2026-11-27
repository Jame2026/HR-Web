import { AssetSearchClear } from '@/features/it-assets-tools/it/components/shared/AssetSearchClear';
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import { memo } from 'react';

interface AssetCategoryFilterBarProps {
    searchQuery: string;
    setSearchQuery: (q: string) => void;
    featureFilter: string;
    setFeatureFilter: (f: string) => void;
    statusFilter: string;
    setStatusFilter: (s: string) => void;
}

export const AssetCategoryFilterBar = memo(function AssetCategoryFilterBar({
    searchQuery,
    setSearchQuery,
    featureFilter,
    setFeatureFilter,
    statusFilter,
    setStatusFilter,
}: AssetCategoryFilterBarProps) {
    const $ui = useAppUiText();
    return (
        <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Search Box with blue search button attached on right */}
            <div className="flex rounded-sm overflow-hidden border border-input bg-white max-w-sm w-full shadow-none focus-within:border-primary asset-search h-10">
                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={$ui('Search...')}
                    aria-label={$ui('Search')}
                    className="min-w-0 flex-1 px-3 py-1 text-xs text-foreground placeholder-slate-400 focus:outline-none bg-white"
                />
                {searchQuery ? (
                    <AssetSearchClear onClear={() => setSearchQuery('')} />
                ) : (
                    <span aria-hidden="true" className="px-2.5 text-muted-foreground flex items-center justify-center">
                        <i className="ri-search-line text-xs" />
                    </span>
                )}
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2">
                {/* Features Filter Pill */}
                <div className="relative">
                    <AssetSelect
                        aria-label={$ui('Features')}
                        value={featureFilter}
                        onChange={(e) => setFeatureFilter(e.target.value)}
                        className="asset-toolbar-select appearance-none px-3 py-1.5 pr-8 asset-toolbar-select rounded border border-input text-xs text-foreground bg-white hover:border-slate-400 focus:outline-none focus:border-primary cursor-pointer shadow-none"
                    >
                        <option value="All">{$ui('Features')}</option>
                        <option value="Track Serial Number">{$ui('Track Serial Number')}</option>
                        <option value="Track Warranty">{$ui('Track Warranty')}</option>
                        <option value="Track Tagging">{$ui('Track Tagging')}</option>
                        <option value="Allow Request">{$ui('Allow Request')}</option>
                        <option value="Manage Quantity">{$ui('Manage Quantity')}</option>
                    </AssetSelect>
                    <i className="ri-arrow-down-s-line text-muted-foreground text-xs absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Status Filter Pill */}
                <div className="relative">
                    <AssetSelect
                        aria-label={$ui('Status')}
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="asset-toolbar-select appearance-none px-3 py-1.5 pr-8 asset-toolbar-select rounded border border-input text-xs text-foreground bg-white hover:border-slate-400 focus:outline-none focus:border-primary cursor-pointer shadow-none"
                    >
                        <option value="All">{$ui('Status')}</option>
                        <option value="Active">{$ui('Active')}</option>
                        <option value="Inactive">{$ui('Inactive')}</option>
                    </AssetSelect>
                    <i className="ri-arrow-down-s-line text-muted-foreground text-xs absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
            </div>
        </div>
    );
});
