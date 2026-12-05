import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover';
import { AssetSearchInput } from '@/features/it-assets-tools/it/components/shared/AssetSearchInput';
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useState } from 'react';
import { useAssetFilterCatalogs } from '../../hooks/useAssetFilterCatalogs';
import { useUiText } from '@/hooks/useUiText';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import type { Branch, ITAsset } from '../../types';
import { formatRecordDate } from './assignmentRecords';

export function AssetSelectionDialog({
    assets,
    branches = [],
    loading = false,
    error = '',
    onRetry,
    selectedIds,
    onSelect,
    onClose,
}: {
    assets: ITAsset[];
    branches?: Branch[];
    loading?: boolean;
    error?: string;
    onRetry?: () => void;
    selectedIds: string[];
    onSelect: (ids: string[]) => void;
    onClose: () => void;
}) {
    const $ui = useUiText();
    const catalogs = useAssetFilterCatalogs(true);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const [businessUnit, setBusinessUnit] = useState('');
    const [condition, setCondition] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [selection, setSelection] = useState(selectedIds);
    const availableIds = new Set(assets.map((asset) => asset.id));
    const validSelection = selection.filter((id) => availableIds.has(id));
    const query = search.trim().toLowerCase();
    const businessUnits = [...new Map([
        ...assets.flatMap((asset) => asset.branch_id ? [[asset.branch_id, asset.branches?.name || $ui('Unknown')] as const] : []),
        ...branches.map((branch) => [branch.id, branch.name] as const),
    ]).entries()]
        .sort((a, b) => a[1].localeCompare(b[1]));
    const visible = assets.filter(
        (asset) =>
            (!businessUnit || asset.branch_id === businessUnit) &&
            (!category || asset.category === category) &&
            (!condition || asset.condition === condition) &&
            (!query ||
                [asset.name, asset.asset_tag, asset.category, asset.serial_number, asset.description, asset.branches?.name].some((value) =>
                    value?.toLowerCase().includes(query),
                )),
    );
    const all = visible.length > 0 && visible.every((asset) => selection.includes(asset.id));
    const toggle = (id: string) =>
        setSelection((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));
    const field = 'w-full rounded-lg border border-input bg-white px-3 py-2 text-sm';
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent data-asset-popup=""
                aria-describedby={undefined}
                className="flex w-[calc(100vw-32px)] max-w-5xl flex-col gap-0 overflow-hidden p-0"
            >
                <div className="border-b border-border px-5 py-4">
                    <DialogTitle className="text-sm font-semibold text-primary">{$ui('SELECT ASSET')}</DialogTitle>
                </div>
                <div className="space-y-3 border-b border-border p-4">
                    <div className="flex items-center justify-between gap-3">
                        <AssetSearchInput autoFocus id="asset-picker-search" value={search} onValueChange={setSearch} aria-label={$ui('Search assets')} />
                        <Popover open={showFilters} onOpenChange={setShowFilters}>
                            <PopoverTrigger asChild>
                                <button
                                    type="button"
                                    className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-primary px-4 py-2 text-sm text-primary"
                                >
                                    {$ui('Filter')}
                                    {(businessUnit || category || condition) && (
                                        <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                                    )}
                                    <i className="ri-arrow-down-s-line" aria-hidden="true" />
                                </button>
                            </PopoverTrigger>
                            <PopoverContent data-asset-popup="" align="end" className="w-80 max-w-[calc(100vw-32px)] space-y-3 rounded-lg">
                                <div id="asset-picker-filters" className="grid gap-3">
                                    <div>
                                        <label htmlFor="asset-picker-bu" className="mb-1 block text-xs text-muted-foreground">
                                            {$ui('Business Unit (BU)')}
                                        </label>
                                        <AssetSelect id="asset-picker-bu" aria-label={$ui('Business Unit (BU)')}
                                            value={businessUnit}
                                            onChange={(event) => {
                                                setBusinessUnit(event.target.value);
                                            }}
                                            className={field}>
                                            <option value="">{$ui('All Business Units (BU)')}</option>
                                            {businessUnits.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                                        </AssetSelect>
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="asset-picker-category"
                                            className="mb-1 block text-xs text-muted-foreground"
                                        >
                                            {$ui('Category')}
                                        </label>
                                        <AssetSelect
                                            id="asset-picker-category"
                                            value={category}
                                            onChange={(event) => setCategory(event.target.value)}
                                            className={field}
                                        >
                                            <option value="">{$ui('All Categories')}</option>
                                            {[...new Set([...catalogs.categories, ...assets.map((asset) => asset.category)].filter(Boolean))]
                                                .sort()
                                                .map((value) => (
                                                    <option key={value} value={value}>
                                                        {value}
                                                    </option>
                                                ))}
                                        </AssetSelect>
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="asset-picker-condition"
                                            className="mb-1 block text-xs text-muted-foreground"
                                        >
                                            {$ui('Condition')}
                                        </label>
                                        <AssetSelect
                                            id="asset-picker-condition"
                                            value={condition}
                                            onChange={(event) => setCondition(event.target.value)}
                                        >
                                            <option value="">{$ui('All')}</option>
                                            {[...new Set([...catalogs.conditions, ...assets.map((asset) => asset.condition)].filter(Boolean))]
                                                .sort()
                                                .map((value) => (
                                                    <option key={value} value={value}>
                                                        {value}
                                                    </option>
                                                ))}
                                        </AssetSelect>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCategory('');
                                        setBusinessUnit('');
                                        setCondition('');
                                    }}
                                    className="text-sm text-primary hover:underline"
                                >
                                    {$ui('Clear Filters')}
                                </button>
                            </PopoverContent>
                        </Popover>
                    </div>
                </div>
                <div className="min-h-40 overflow-auto">
                    <table className="w-full min-w-[850px] text-left text-sm">
                        <thead className="sticky top-0 bg-muted">
                            <tr>
                                <th className="p-3">
                                    <input
                                        type="checkbox"
                                        className="cursor-pointer disabled:cursor-not-allowed"
                                        aria-label={$ui('Select all visible assets')}
                                        disabled={loading || !!error || !visible.length}
                                        checked={all}
                                        ref={(node) => {
                                            if (node)
                                                node.indeterminate =
                                                    !all && visible.some((asset) => selection.includes(asset.id));
                                        }}
                                        onChange={() =>
                                            setSelection((current) =>
                                                all
                                                    ? current.filter((id) => !visible.some((asset) => asset.id === id))
                                                    : [...new Set([...current, ...visible.map((asset) => asset.id)])],
                                            )
                                        }
                                    />
                                </th>
                                {['No.', 'Category', 'Business Unit (BU)', 'Asset Model', 'Serial Number', 'Date', 'Condition', 'Status', 'Actions'].map(
                                    (label) => (
                                        <th key={label} className="whitespace-nowrap px-3 py-3 font-medium">
                                            {$ui(label)}
                                        </th>
                                    ),
                                )}
                            </tr>
                        </thead>
                        <tbody aria-busy={loading}>
                            {!loading && !error && visible.map((asset, index) => (
                                <tr
                                    key={asset.id}
                                    className={`border-b border-border ${selection.includes(asset.id) ? 'bg-primary/5' : 'hover:bg-muted/50'}`}
                                >
                                    <td className="p-3">
                                        <input
                                            type="checkbox"
                                            className="cursor-pointer disabled:cursor-not-allowed"
                                            aria-label={`${$ui('Select asset')}: ${asset.name} · ${asset.asset_tag || asset.id}`}
                                            checked={selection.includes(asset.id)}
                                            onChange={() => toggle(asset.id)}
                                        />
                                    </td>
                                    <td className="p-3">{index + 1}</td>
                                    <td className="min-w-40 p-3">{asset.category || asset.type || '—'}</td>
                                    <td className="min-w-40 p-3">{asset.branches?.name || '—'}</td>
                                    <td className="min-w-52 p-3">
                                        <p>{asset.name}</p>
                                        <p className="mt-1 text-xs text-muted-foreground">{asset.asset_tag}</p>
                                    </td>
                                    <td className="whitespace-nowrap p-3">{asset.serial_number?.trim() || '—'}</td>
                                    <td className="whitespace-nowrap p-3">
                                        {formatRecordDate(asset.purchase_date || '')}
                                    </td>
                                    <td className="p-3">
                                        {asset.condition || '—'}
                                        <p className="mt-1 text-xs text-muted-foreground">{asset.site}</p>
                                    </td>
                                    <td className="p-3">
                                        <span className="rounded bg-emerald-50 px-2 py-1 text-xs text-emerald-700">
                                            {$ui('Available')}
                                        </span>
                                    </td>
                                    <td className="p-3 text-right">
                                        <button
                                            type="button"
                                            disabled={selection.includes(asset.id)}
                                            onClick={() => {
                                                setSelection((current) => [...new Set([...current, asset.id])]);
                                            }}
                                            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground hover:bg-primary/90 disabled:cursor-default disabled:opacity-50"
                                        >
                                            <i className="ri-user-add-line" aria-hidden="true" />
                                            {$ui(selection.includes(asset.id) ? 'Selected' : 'Assign')}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {(loading || error || !visible.length) && (
                                <tr>
                                    <td colSpan={10} className="p-10 text-center text-muted-foreground">
                                        {loading ? <span role="status">{$ui('Loading...')}</span> : error ? (
                                            <div role="alert" className="space-y-2">
                                                <p>{error}</p>
                                                {onRetry && <button type="button" onClick={onRetry} className="text-primary hover:underline">{$ui('Retry')}</button>}
                                            </div>
                                        ) : $ui('No matching assets found')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-border p-4">
                    <span className="text-sm text-muted-foreground">
                        {$ui('{{count}} selected', { count: validSelection.length })}
                    </span>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg border border-input px-4 py-2 text-sm"
                        >
                            {$ui('Discard')}
                        </button>
                        <button
                            type="button"
                            disabled={loading || !!error || validSelection.length === 0}
                            onClick={() => {
                                if (!validSelection.length) return;
                                onSelect(validSelection);
                                onClose();
                            }}
                            className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {$ui('Select')}
                        </button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
