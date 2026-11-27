import { AssetSearchClear } from '@/features/it-assets-tools/it/components/shared/AssetSearchClear';
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useState } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import type { ITAsset } from '../../types';
import { formatRecordDate } from './assignmentRecords';

export function AssetSelectionDialog({
    assets,
    selectedIds,
    onSelect,
    onClose,
}: {
    assets: ITAsset[];
    selectedIds: string[];
    onSelect: (ids: string[]) => void;
    onClose: () => void;
}) {
    const $ui = useUiText();
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const [site, setSite] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [selection, setSelection] = useState(selectedIds);
    const query = search.trim().toLowerCase();
    const visible = assets.filter(
        (asset) =>
            (!category || asset.category === category) &&
            (!site || asset.site === site) &&
            (!query ||
                [asset.name, asset.asset_tag, asset.category, asset.serial_number, asset.description].some((value) =>
                    value?.toLowerCase().includes(query),
                )),
    );
    const all = visible.length > 0 && visible.every((asset) => selection.includes(asset.id));
    const toggle = (id: string) =>
        setSelection((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));
    const field = 'w-full rounded border border-input bg-white px-3 py-2 text-sm';
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent
                aria-describedby={undefined}
                className="flex w-[calc(100vw-32px)] max-w-5xl flex-col gap-0 overflow-hidden p-0"
            >
                <div className="border-b border-border px-5 py-4">
                    <DialogTitle className="text-sm font-semibold text-primary">{$ui('SELECT ASSET')}</DialogTitle>
                </div>
                <div className="space-y-3 border-b border-border p-4">
                    <div className="flex items-center justify-between gap-3">
                        <div className="relative w-full max-w-sm">
                            <label className="sr-only" htmlFor="asset-picker-search">
                                {$ui('Search assets')}
                            </label>
                            <input
                                autoFocus
                                id="asset-picker-search"
                                placeholder={$ui('Search...')}
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                className={`${field} pr-20`}
                            />
                            {search ? (
                                <AssetSearchClear
                                    onClear={() => {
                                        setSearch('');
                                    }}
                                    className="absolute right-1 top-1/2 -translate-y-1/2"
                                />
                            ) : (
                                <i
                                    className="ri-search-line absolute right-3 top-2.5 text-primary"
                                    aria-hidden="true"
                                />
                            )}
                        </div>
                        <button
                            type="button"
                            aria-expanded={showFilters}
                            aria-controls="asset-picker-filters"
                            onClick={() => setShowFilters((value) => !value)}
                            className="shrink-0 rounded-full border border-primary px-4 py-2 text-sm text-primary"
                        >
                            {$ui('Filter')}
                            <i className="ri-arrow-down-s-line ml-1" aria-hidden="true" />
                        </button>
                    </div>
                    {showFilters && (
                        <div id="asset-picker-filters" className="grid gap-3 sm:grid-cols-2">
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
                                    {[...new Set(assets.map((asset) => asset.category).filter(Boolean))]
                                        .sort()
                                        .map((value) => (
                                            <option key={value} value={value}>
                                                {value}
                                            </option>
                                        ))}
                                </AssetSelect>
                            </div>
                            <div>
                                <label htmlFor="asset-picker-site" className="mb-1 block text-xs text-muted-foreground">
                                    {$ui('Asset Site')}
                                </label>
                                <AssetSelect
                                    id="asset-picker-site"
                                    value={site}
                                    onChange={(event) => setSite(event.target.value)}
                                    className={field}
                                >
                                    <option value="">{$ui('All Sites')}</option>
                                    {[...new Set(assets.map((asset) => asset.site).filter(Boolean))]
                                        .sort()
                                        .map((value) => (
                                            <option key={value} value={value!}>
                                                {value}
                                            </option>
                                        ))}
                                </AssetSelect>
                            </div>
                        </div>
                    )}
                </div>
                <div className="min-h-40 overflow-auto">
                    <table className="w-full min-w-[850px] text-left text-sm">
                        <thead className="sticky top-0 bg-muted">
                            <tr>
                                <th className="p-3">
                                    <input
                                        type="checkbox"
                                        aria-label={$ui('Select all visible assets')}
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
                                {['No.', 'Category', 'Name', 'Purchase Date', 'Description', 'Condition', 'Status'].map(
                                    (label) => (
                                        <th key={label} className="px-3 py-3 font-medium">
                                            {$ui(label)}
                                        </th>
                                    ),
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {visible.map((asset, index) => (
                                <tr
                                    key={asset.id}
                                    className={`border-b border-border ${selection.includes(asset.id) ? 'bg-primary/5' : 'hover:bg-muted/50'}`}
                                >
                                    <td className="p-3">
                                        <input
                                            type="checkbox"
                                            aria-label={`${$ui('Select asset')}: ${asset.name} · ${asset.asset_tag || asset.id}`}
                                            checked={selection.includes(asset.id)}
                                            onChange={() => toggle(asset.id)}
                                        />
                                    </td>
                                    <td className="p-3">{index + 1}</td>
                                    <td className="min-w-40 p-3">{asset.category || asset.type || '—'}</td>
                                    <td className="min-w-52 p-3">
                                        <p>{asset.name}</p>
                                        <p className="mt-1 text-xs text-muted-foreground">{asset.asset_tag}</p>
                                    </td>
                                    <td className="whitespace-nowrap p-3">
                                        {formatRecordDate(asset.purchase_date || '')}
                                    </td>
                                    <td className="min-w-40 p-3">{asset.description || '—'}</td>
                                    <td className="p-3">
                                        {asset.condition || '—'}
                                        <p className="mt-1 text-xs text-muted-foreground">{asset.site}</p>
                                    </td>
                                    <td className="p-3">
                                        <span className="rounded bg-emerald-50 px-2 py-1 text-xs text-emerald-700">
                                            {$ui('Available')}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                            {!visible.length && (
                                <tr>
                                    <td colSpan={8} className="p-10 text-center text-muted-foreground">
                                        {$ui('No matching assets found')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-border p-4">
                    <span className="text-sm text-muted-foreground">
                        {$ui('{{count}} selected', { count: selection.length })}
                    </span>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                onSelect(selection.filter((id) => assets.some((asset) => asset.id === id)));
                                onClose();
                            }}
                            className="rounded bg-primary px-4 py-2 text-sm text-primary-foreground"
                        >
                            {$ui('Select')}
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded border border-input px-4 py-2 text-sm"
                        >
                            {$ui('Discard')}
                        </button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
