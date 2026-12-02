import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import { memo, useState } from 'react';
import { Popover, PopoverTrigger, PopoverContent } from '@/shared/components/ui/popover';

interface AssetFilterDropdownProps {
    assetTypeFilter: string;
    setAssetTypeFilter: (type: string) => void;
    assetStatusFilter: string;
    setAssetStatusFilter: (status: string) => void;
    assetConditionFilter?: string;
    setAssetConditionFilter?: (condition: string) => void;
    conditions: string[];
    categories: string[];
}

export const AssetFilterDropdown = memo(function AssetFilterDropdown({
    assetTypeFilter,
    setAssetTypeFilter,
    assetStatusFilter,
    setAssetStatusFilter,
    assetConditionFilter = 'all',
    setAssetConditionFilter,
    conditions,
    categories,
}: AssetFilterDropdownProps) {
    const $ui = useAppUiText();
    const [showFilterMenu, setShowFilterMenu] = useState(false);
    const activeCount = [assetTypeFilter, assetStatusFilter, assetConditionFilter].filter((value) => value !== 'all').length;
    const hasActiveFilters = activeCount > 0;

    const clearAllFilters = () => {
        setAssetTypeFilter('all');
        setAssetStatusFilter('all');
        if (setAssetConditionFilter) setAssetConditionFilter('all');
        setShowFilterMenu(false);
    };

    return (
        <div className="relative">
            <Popover open={showFilterMenu} onOpenChange={setShowFilterMenu}>
                <PopoverTrigger asChild>
                    <button
                        type="button"
                        className={`inline-flex h-10 items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring ${hasActiveFilters ? 'border-primary/50' : 'border-input'}`}
                    >
                        <span>{$ui('Filter')}</span>
                        {hasActiveFilters && <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary/10 text-[11px] text-primary">{activeCount}</span>}
                        <i className="ri-arrow-down-s-line text-xs text-muted-foreground" aria-hidden="true" />
                    </button>
                </PopoverTrigger>
                <PopoverContent data-asset-popup="" align="end" sideOffset={8} aria-label={$ui('Filter Assets')} className="w-80 max-w-[calc(100vw-24px)] space-y-4 rounded-lg bg-popover p-4 text-sm">
                    <div className="flex items-center justify-between pb-2 border-b border-border">
                        <span className="font-medium text-foreground uppercase tracking-wider text-[11px]">
                            {$ui('Filter Assets')}
                        </span>
                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearAllFilters}
                                className="text-[11px] font-medium text-primary hover:underline"
                            >
                                {$ui('Reset')}
                            </button>
                        )}
                    </div>

                    {/* Category Filter */}
                    <div>
                        <label className="block text-[11px] font-medium text-foreground mb-1">
                            {$ui('Asset Category')}
                        </label>
                        <AssetSelect
                            aria-label={$ui('Asset Category')}
                            value={assetTypeFilter}
                            onChange={(e) => setAssetTypeFilter(e.target.value)}
                            className="w-full"
                        >
                            <option value="all">{$ui('All Categories')}</option>
                            {categories.map((cat) => (
                                <option key={cat} value={cat}>
                                    {cat}
                                </option>
                            ))}
                        </AssetSelect>
                    </div>

                    {/* Status Filter */}
                    <div>
                        <label className="block text-[11px] font-medium text-foreground mb-1">{$ui('Status')}</label>
                        <AssetSelect
                            aria-label={$ui('Status')}
                            value={assetStatusFilter}
                            onChange={(e) => setAssetStatusFilter(e.target.value)}
                            className="w-full"
                        >
                            <option value="all">{$ui('All Statuses')}</option>
                            <option value="active">{$ui('Assigned')}</option>
                            <option value="inventory">{$ui('In Stock')}</option>
                            <option value="maintenance">{$ui('Under Repair')}</option>
                            <option value="retired">{$ui('Retired')}</option>
                        </AssetSelect>
                    </div>

                    {/* Condition Filter */}
                    {setAssetConditionFilter && (
                        <div>
                            <label className="block text-[11px] font-medium text-foreground mb-1">
                                {$ui('Condition')}
                            </label>
                            <AssetSelect
                                aria-label={$ui('Condition')}
                                value={assetConditionFilter}
                                onChange={(e) => setAssetConditionFilter(e.target.value)}
                                className="w-full"
                            >
                                <option value="all">{$ui('All Conditions')}</option>
                                {conditions.map((cond) => (
                                    <option key={cond} value={cond}>
                                        {cond}
                                    </option>
                                ))}
                            </AssetSelect>
                        </div>
                    )}
                </PopoverContent>
            </Popover>
        </div>
    );
});
