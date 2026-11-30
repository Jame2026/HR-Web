import { AssetSearchClear } from '@/features/it-assets-tools/it/components/shared/AssetSearchClear';
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import { memo, type ReactNode } from 'react';

interface AssetCategoryFilterBarProps {
    searchQuery: string;
    setSearchQuery: (q: string) => void;
    featureFilter: string;
    setFeatureFilter: (f: string) => void;
    statusFilter: string;
    setStatusFilter: (s: string) => void;
    actions?: ReactNode;
}

export const AssetCategoryFilterBar = memo(function AssetCategoryFilterBar({
    searchQuery,
    setSearchQuery,
    featureFilter,
    setFeatureFilter,
    statusFilter,
    setStatusFilter,
    actions,
}: AssetCategoryFilterBarProps) {
    const $ui = useAppUiText();
    return (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
                {/* Status */}
                <div className="w-36 shrink-0">
                    <AssetSelect
                        aria-label={$ui('Status')}
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="asset-toolbar-select w-full"
                    >
                        <option value="All">{$ui('Status')}</option>
                        <option value="Active">{$ui('Active')}</option>
                        <option value="Inactive">{$ui('Inactive')}</option>
                    </AssetSelect>
                </div>

                {/* Search */}
                <div className="asset-search">
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={$ui('Search...')}
                        aria-label={$ui('Search')}
                        className="asset-search-input"
                    />
                    {searchQuery && (
                        <AssetSearchClear onClear={() => setSearchQuery('')} className="asset-search-clear" />
                    )}
                    <span aria-hidden="true" className="asset-search-submit">
                        <i className="ri-search-line" />
                    </span>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
                <div className="w-44 shrink-0">
                    <AssetSelect
                        aria-label={$ui('Features')}
                        value={featureFilter}
                        onChange={(e) => setFeatureFilter(e.target.value)}
                        className="asset-toolbar-select w-full"
                    >
                        <option value="All">{$ui('Features')}</option>
                        <option value="Track Serial Number">{$ui('Track Serial Number')}</option>
                        <option value="Track Warranty">{$ui('Track Warranty')}</option>
                        <option value="Track Tagging">{$ui('Track Tagging')}</option>
                        <option value="Allow Request">{$ui('Allow Request')}</option>
                        <option value="Manage Quantity">{$ui('Manage Quantity')}</option>
                    </AssetSelect>
                </div>
                {actions && <div className="asset-directory-tools flex flex-wrap items-center gap-2">{actions}</div>}
            </div>
        </div>
    );
});
