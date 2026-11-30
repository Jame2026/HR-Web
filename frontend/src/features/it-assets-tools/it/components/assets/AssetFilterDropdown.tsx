import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import { memo, useState, useRef, useEffect } from 'react';
import type { Branch } from '../../types';

interface AssetFilterDropdownProps {
    assetTypeFilter: string;
    setAssetTypeFilter: (type: string) => void;
    assetStatusFilter: string;
    setAssetStatusFilter: (status: string) => void;
    assetConditionFilter?: string;
    setAssetConditionFilter?: (condition: string) => void;
    assetBranchFilter: string;
    setAssetBranchFilter: (branch: string) => void;
    branches: Branch[];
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
    assetBranchFilter,
    setAssetBranchFilter,
    branches,
    conditions,
    categories,
}: AssetFilterDropdownProps) {
    const $ui = useAppUiText();
    const [showFilterMenu, setShowFilterMenu] = useState(false);
    const filterRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
                setShowFilterMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const hasActiveFilters =
        assetTypeFilter !== 'all' ||
        assetStatusFilter !== 'all' ||
        assetConditionFilter !== 'all' ||
        assetBranchFilter !== 'all';

    const clearAllFilters = () => {
        setAssetTypeFilter('all');
        setAssetStatusFilter('all');
        if (setAssetConditionFilter) setAssetConditionFilter('all');
        setAssetBranchFilter('all');
        setShowFilterMenu(false);
    };

    return (
        <div className="relative" ref={filterRef}>
            <button
                type="button"
                onClick={() => setShowFilterMenu((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-primary/30 bg-white hover:bg-primary/5 text-primary text-xs font-medium transition-all shadow-none cursor-pointer h-7 ${
                    hasActiveFilters ? 'ring-2 ring-primary/20 font-medium' : ''
                }`}
            >
                <span>{$ui('Filter')}</span>
                <i className="ri-arrow-down-s-line text-xs" />
            </button>

            {showFilterMenu && (
                <div className="absolute right-0 mt-1.5 w-64 bg-white rounded-lg shadow-md border border-border p-4 z-40 animate-in fade-in zoom-in-95 duration-100 text-xs space-y-3">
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
                            value={assetTypeFilter}
                            onChange={(e) => setAssetTypeFilter(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-md border border-border bg-muted text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary"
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
                            value={assetStatusFilter}
                            onChange={(e) => setAssetStatusFilter(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-md border border-border bg-muted text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary"
                        >
                            <option value="all">{$ui('All Statuses')}</option>
                            <option value="active">{$ui('Active / Deployed')}</option>
                            <option value="inventory">{$ui('In Stock / Ready')}</option>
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
                                value={assetConditionFilter}
                                onChange={(e) => setAssetConditionFilter(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-md border border-border bg-muted text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary"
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

                    {/* Site / Branch Filter */}
                    {branches.length > 0 && (
                        <div>
                            <label className="block text-[11px] font-medium text-foreground mb-1">
                                {$ui('Work Site / Branch')}
                            </label>
                            <AssetSelect
                                value={assetBranchFilter}
                                onChange={(e) => setAssetBranchFilter(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-md border border-border bg-muted text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary"
                            >
                                <option value="all">{$ui('All Sites')}</option>
                                {branches.map((b) => (
                                    <option key={b.id} value={b.id}>
                                        {b.name}
                                    </option>
                                ))}
                            </AssetSelect>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
});
