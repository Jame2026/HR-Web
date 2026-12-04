import { assetStatusConfig } from '../../assetStatuses';
import type { latestAssetLifecycleDates } from "../assignments/assignmentRecords";
import { useStorageImages } from "@/hooks/useStorageImage";
import { formatAssetDate } from '../../assetDates';
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import { memo, useMemo, useState } from 'react';
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from '@/shared/components/ui/dropdown-menu';
import type { ITAsset } from '../../types';
import { assetConditionClasses } from '../../constants';

interface AssetsTableViewProps {
    assets: ITAsset[];
    lifecycleDates?: ReturnType<typeof latestAssetLifecycleDates>;
    canManage: boolean;
    onView: (id: string) => void;
    onEdit: (asset: ITAsset) => void;
    onRequestRepair?: (asset: ITAsset) => void;
    onDelete: (asset: ITAsset) => void;
    selectedAssetIds?: string[];
    onToggleSelect?: (id: string) => void;
    onToggleSelectAll?: () => void;
}

type SortField = 'name' | 'condition' | 'status';

export const AssetsTableView = memo(function AssetsTableView({
    assets,
    lifecycleDates,
    canManage,
    onView,
    onEdit,
    onRequestRepair,
    onDelete,
    selectedAssetIds = [],
    onToggleSelect,
    onToggleSelectAll,
}: AssetsTableViewProps) {
    const $ui = useAppUiText();
    const photoUrls = useMemo(() => assets.flatMap((asset) => asset.photo_url ? [asset.photo_url] : []), [assets]);
    const imageUrls = useStorageImages(photoUrls);
    const [sortField, setSortField] = useState<SortField | null>(null);
    const [sortAsc, setSortAsc] = useState(true);

    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortAsc(!sortAsc);
        } else {
            setSortField(field);
            setSortAsc(true);
        }
    };

    const sortedAssets = [...assets].sort((a, b) => {
        if (!sortField) return 0;
        let valA = '';
        let valB = '';

        switch (sortField) {
            case 'name':
                valA = a.branch_model?.trim() || a.name;
                valB = b.branch_model?.trim() || b.name;
                break;
            case 'condition':
                valA = a.condition || '';
                valB = b.condition || '';
                break;
            case 'status':
                valA = a.status || '';
                valB = b.status || '';
                break;
        }

        const cmp = valA.localeCompare(valB, undefined, { numeric: true, sensitivity: 'base' });
        return sortAsc ? cmp : -cmp;
    });

    const allSelected = assets.length > 0 && assets.every((asset) => selectedAssetIds.includes(asset.id));
    const isSomeSelected = !allSelected && assets.some((asset) => selectedAssetIds.includes(asset.id));

    return (
        <div className="asset-directory-scroll">
            <table className="asset-directory-table w-full text-left text-xs border-collapse">
                <thead>
                    <tr className="border-b border-border bg-muted/60 text-[11px] font-medium text-muted-foreground select-none">
                        {/* Checkbox Column */}
                        <th className="w-10 px-4 py-3 text-center border-r border-transparent">
                            <input
                                type="checkbox"
                                aria-label={$ui('Select all visible assets')}
                                disabled={!assets.length || !onToggleSelectAll}
                                checked={allSelected}
                                ref={(el) => {
                                    if (el) el.indeterminate = isSomeSelected;
                                }}
                                onChange={onToggleSelectAll}
                                className="w-3.5 h-3.5 rounded-sm border-input text-primary focus:ring-primary cursor-pointer"
                            />
                        </th>

                        {/* No. Column */}
                        <th className="px-3 py-3 w-12 text-foreground font-medium">{$ui('No.')}</th>

                        {/* Name Column */}
                        <th
                            onClick={() => handleSort('name')}
                            className="px-4 py-3 cursor-pointer hover:bg-accent transition-colors font-medium"
                        >
                            <div className="flex items-center gap-1.5">
                                <span className="text-foreground font-medium">{$ui('Asset Model')}</span>
                                <i className="ri-arrow-up-down-line text-muted-foreground text-[11px]" />
                            </div>
                        </th>

                        {['Assigned', 'Return', 'In Repair', 'Business Unit (BU)', 'Use For', 'Serial Number', 'Asset Cost', 'Location'].map((label) => (
                            <th key={label} scope="col" className="whitespace-nowrap px-4 py-3 font-medium">
                                {$ui(label)}
                            </th>
                        ))}

                        {/* Condition Column */}
                        <th
                            onClick={() => handleSort('condition')}
                            className="px-4 py-3 cursor-pointer hover:bg-accent transition-colors font-medium"
                        >
                            <div className="flex items-center gap-1.5">
                                <span className="text-foreground font-medium">{$ui('Condition')}</span>
                                <i className="ri-arrow-up-down-line text-muted-foreground text-[11px]" />
                            </div>
                        </th>

                        {/* Status Column */}
                        <th
                            onClick={() => handleSort('status')}
                            className="px-4 py-3 cursor-pointer hover:bg-accent transition-colors font-medium"
                        >
                            <div className="flex items-center gap-1.5">
                                <span className="text-foreground font-medium">{$ui('Status')}</span>
                                <i className="ri-arrow-up-down-line text-muted-foreground text-[11px]" />
                            </div>
                        </th>
                        {canManage && (
                            <th scope="col" className="w-14 px-3 py-3 text-right">
                                {$ui('Actions')}
                            </th>
                        )}
                    </tr>
                </thead>

                <tbody>
                    {sortedAssets.length === 0 ? (
                        /* Empty State matching Screenshot 1 */
                        <tr>
                            <td
                                colSpan={canManage ? 14 : 13}
                                className="py-3 px-4 text-center bg-[#f4f6f9] border-t border-border text-xs font-medium text-foreground"
                            >
                                {$ui('No records found')}
                            </td>
                        </tr>
                    ) : (
                        sortedAssets.map((storedAsset, index) => {
                            const asset = {
                                ...storedAsset,
                                photo_url: storedAsset.photo_url ? imageUrls.get(storedAsset.photo_url) : undefined,
                            };
                            const model = asset.branch_model?.trim() || asset.name;
                            const isSelected = selectedAssetIds.includes(asset.id);
                            const statusCfg = assetStatusConfig(asset);

                            return (
                                <tr
                                    key={asset.id}
                                    className={`border-b border-border transition-colors group ${
                                        isSelected ? 'bg-sky-50/50 hover:bg-sky-50/80' : 'hover:bg-accent'
                                    }`}
                                >
                                    {/* Checkbox */}
                                    <td className="w-10 px-4 py-3 text-center">
                                        <input
                                            type="checkbox"
                                            aria-label={$ui('Select {{value0}}', { value0: model })}
                                            checked={isSelected}
                                            onChange={() => onToggleSelect?.(asset.id)}
                                            className="w-3.5 h-3.5 rounded-sm border-input text-primary focus:ring-primary cursor-pointer"
                                        />
                                    </td>

                                    {/* No. */}
                                    <td className="px-3 py-3 text-foreground font-medium text-xs">
                                        {index + 1}
                                    </td>

                                    {/* Name */}
                                    <td className="px-4 py-3 text-foreground font-medium max-w-[200px] truncate">
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0 truncate">
                                                {asset.photo_url && (
                                                    <img
                                                        src={asset.photo_url}
                                                        alt={model}
                                                        className="w-6 h-6 rounded-xs object-cover border border-border shrink-0"
                                                    />
                                                )}
                                                <span className="truncate" title={model}>
                                                    {model}
                                                </span>
                                            </div>
                                        </div>
                                    </td>

                                    <td className="whitespace-nowrap px-4 py-3">
                                        {formatAssetDate(lifecycleDates?.assigned.get(asset.id))}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3">
                                        {formatAssetDate(lifecycleDates?.returned.get(asset.id))}
                                    </td>
                                    {/* Repair start date, only while the asset is under repair. */}
                                    <td className="whitespace-nowrap px-4 py-3">
                                        {asset.status === 'maintenance'
                                            ? formatAssetDate(lifecycleDates?.repair.get(asset.id))
                                            : '—'}
                                    </td>
                                    <td className="px-4 py-3">{asset.branches?.name || '—'}</td>
                                    <td className="px-4 py-3">{asset.use_for || '—'}</td>
                                    <td className="whitespace-nowrap px-4 py-3">{asset.serial_number || '—'}</td>
                                    <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                                        {asset.price == null
                                            ? '—'
                                            : `${asset.price_currency || 'USD'} ${Number(asset.price).toFixed(2)}`}
                                    </td>
                                    <td className="px-4 py-3">{asset.site || '—'}</td>

                                    {/* Condition */}
                                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${assetConditionClasses(asset.condition)}`}>
                                            {asset.condition || '—'}
                                        </span>
                                    </td>

                                    {/* Status */}
                                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                                        <span
                                            style={statusCfg.style} className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border}`}
                                        >
                                            <span style={statusCfg.dotStyle} className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                                            {$ui(statusCfg.label)}
                                        </span>
                                    </td>
                                    {canManage && (
                                        <td className="w-14 px-3 py-3 text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <button
                                                        type="button"
                                                        aria-label={`${$ui('Actions')}: ${model}`}
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent"
                                                    >
                                                        <i className="ri-more-2-fill text-lg" aria-hidden="true" />
                                                    </button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent data-asset-popup="" align="end" className="min-w-[8rem]">
                                                    <DropdownMenuItem onSelect={() => onView(asset.id)}>
                                                        <i className="ri-eye-line" aria-hidden="true" />
                                                        {$ui('View Details')}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onSelect={() => onEdit(storedAsset)}>
                                                        <i className="ri-edit-line" aria-hidden="true" />
                                                        {$ui('Edit')}
                                                    </DropdownMenuItem>
                                                    {onRequestRepair && asset.status !== 'retired' && (
                                                        <DropdownMenuItem onSelect={() => onRequestRepair(storedAsset)}>
                                                            <i className="ri-tools-line" aria-hidden="true" />
                                                            {$ui('Request Repair')}
                                                        </DropdownMenuItem>
                                                    )}
                                                    <DropdownMenuItem
                                                        onSelect={() => onDelete(storedAsset)}
                                                        className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                                                    >
                                                        <i className="ri-delete-bin-line" aria-hidden="true" />
                                                        {$ui('Delete')}
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </td>
                                    )}
                                </tr>
                            );
                        })
                    )}
                </tbody>
            </table>
        </div>
    );
});
