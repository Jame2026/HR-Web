import { AssetSettingsImport, mapNamedAssetSetting } from "../../shared/AssetSettingsImport";
import { AssetExportMenu } from "../../assets/AssetExportMenu";
import { exportAssetRows } from "../../../exportUtils";
import { useAssetDetail } from "../../../hooks/useAssetDetail";
import { AssetDetailPage } from "../../shared/AssetDetailPage";
import { AssetSearchClear } from '@/features/it-assets-tools/it/components/shared/AssetSearchClear';
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { Checkbox } from '@/shared/components/ui/checkbox';
import { confirmAction } from '@/shared/components/ui/confirmation';
import { useRef, useState } from 'react';
import { useUiText } from '@/hooks/useUiText';
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from '@/shared/components/ui/dropdown-menu';
import type { AssetCategoryType } from '../types';
import { CategoryTypeModal } from './CategoryTypeModal';

interface CategoryTypesSettingsProps {
    types: AssetCategoryType[];
    canManage: boolean;
    loading: boolean;
    saving: boolean;
    error: boolean;
    ready: boolean;
    onReload: () => Promise<void>;
    onSave: (types: AssetCategoryType[]) => Promise<boolean>;
}

export function CategoryTypesSettings({
    types,
    canManage,
    loading,
    saving,
    error,
    ready,
    onReload,
    onSave,
}: CategoryTypesSettingsProps) {
    const $ui = useUiText();
    const [selection, setSelection] = useState<string[]>([]);
    const deleting = useRef(false);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('all');
    const [modal, setModal] = useState<{ item: AssetCategoryType | null } | null>(null);
    const { id: detailId, open: openDetail, close: closeDetail } = useAssetDetail('category-type');
    const detail = types.find((type) => type.id === detailId);
    const query = search.trim().toLowerCase();
    const filtered = types.filter(
        (type) =>
            (status === 'all' || type.status === status) &&
            (!query || type.name.toLowerCase().includes(query) || (type.remark || '').toLowerCase().includes(query)),
    );
    const visibleIds = filtered.map((type) => type.id);
    const selected = visibleIds.filter((id) => selection.includes(id));
    const allChecked = selected.length > 0 && selected.length === visibleIds.length;
    const disabled = !ready || saving || confirmingDelete;

    async function remove(ids: string[], name?: string) {
        if (!canManage || disabled || deleting.current || !ids.length) return;
        deleting.current = true;
        setConfirmingDelete(true);
        try {
            const message = name
                ? $ui('Delete category type "{{name}}"?', { name })
                : $ui('Delete Selected ({{value0}})', { value0: ids.length }) + '?';
            if (!await confirmAction(message)) return;
            const removed = new Set(ids);
            if (await onSave(types.filter((type) => !removed.has(type.id)))) {
                setSelection((current) => current.filter((id) => !removed.has(id)));
            }
        } finally {
            deleting.current = false;
            setConfirmingDelete(false);
        }
    }

    const update = (item: AssetCategoryType) =>
        onSave(
            types.some((type) => type.id === item.id)
                ? types.map((type) => (type.id === item.id ? item : type))
                : [...types, item],
        );

    if (detail) return (
        <AssetDetailPage title={`${$ui('View Category Type')} · ${detail.name}`} onBack={closeDetail}>
            <dl className="grid gap-4 sm:grid-cols-2">
                <div><dt className="text-xs text-muted-foreground">{$ui('Name')}</dt><dd>{detail.name}</dd></div>
                <div><dt className="text-xs text-muted-foreground">{$ui('Status')}</dt><dd>{$ui(detail.status)}</dd></div>
                <div className="sm:col-span-2">
                    <dt className="text-xs text-muted-foreground">{$ui('Remark')}</dt>
                    <dd className="whitespace-pre-wrap break-words">{detail.remark || '—'}</dd>
                </div>
            </dl>
        </AssetDetailPage>
    );

    return (
        <div className="min-w-0 w-full space-y-4">
            <div className="flex items-center justify-between pt-1">
                <h2 className="text-base font-medium text-foreground tracking-tight">{$ui('Category Types')}</h2>
                {canManage && (
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={() => setModal({ item: null })}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-primary/30 bg-white hover:bg-primary/5 text-primary text-xs font-medium transition-all shadow-none cursor-pointer disabled:opacity-50"
                    >
                        <i className="ri-add-circle-line text-xs" aria-hidden="true" />
                        {$ui('Add Category Type')}
                    </button>
                )}
            </div>
            {loading && (
                <p role="status" className="text-xs text-muted-foreground">
                    {$ui('Loading...')}
                </p>
            )}
            {error && (
                <div role="alert" className="flex items-center gap-2 text-xs text-destructive">
                    {$ui('Failed to load category types.')}
                    <button type="button" onClick={() => void onReload()} className="underline">
                        {$ui('Retry')}
                    </button>
                </div>
            )}
            <section className="asset-directory" aria-label={$ui('Category Types')}>
                <div className="asset-directory-toolbar flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
                        <div className="w-36 shrink-0">
                            <label htmlFor="category-type-filter" className="sr-only">
                                {$ui('Filter by status')}
                            </label>
                            <AssetSelect
                                id="category-type-filter"
                                value={status}
                                onChange={(event) => setStatus(event.target.value)}
                                className="asset-toolbar-select w-full"
                            >
                                <option value="all">{$ui('All Statuses')}</option>
                                <option value="Active">{$ui('Active')}</option>
                                <option value="Inactive">{$ui('Inactive')}</option>
                            </AssetSelect>
                        </div>
                        <div className="asset-search">
                            <label htmlFor="category-type-search" className="sr-only">
                                {$ui('Search category types')}
                            </label>
                            <input
                                id="category-type-search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder={$ui('Search...')}
                                className="asset-search-input"
                            />
                            {search && (
                                <AssetSearchClear
                                    onClear={() => {
                                        setSearch('');
                                    }}
                                    className="asset-search-clear"
                                />
                            )}
                            <span aria-hidden="true" className="asset-search-submit">
                                <i className="ri-search-line" />
                            </span>
                        </div>
                    </div>
                    <div className="asset-directory-tools flex flex-wrap items-center gap-2">
                        {canManage && selected.length > 0 && (
                            <button
                                type="button"
                                disabled={disabled}
                                onClick={() => void remove(selected)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg border !border-destructive/40 px-3 text-xs font-medium !text-destructive hover:!bg-destructive/5 disabled:opacity-50"
                            >
                                <i className="ri-delete-bin-line" aria-hidden="true" />
                                {$ui('Delete Selected ({{value0}})', { value0: selected.length })}
                            </button>
                        )}
                        {canManage && <AssetSettingsImport current={types} columns="Name, Remark, Status"
                            mapRow={mapNamedAssetSetting} onSave={onSave} disabled={disabled} />}
                        <AssetExportMenu disabled={!filtered.length || loading} onExport={(format) => exportAssetRows(
                            (selected.length ? filtered.filter((type) => selected.includes(type.id)) : filtered)
                                .map((type) => ({ Name: type.name, Remark: type.remark, Status: type.status })),
                            "asset_category_types", format,
                        )} />
                    </div>
                </div>
                <div className="asset-directory-scroll">
                    <table className="asset-directory-table w-full text-left text-xs">
                        <thead>
                            <tr className="border-b border-border text-muted-foreground">
                                {canManage && <th scope="col" className="w-10 px-4">
                                    <Checkbox aria-label={$ui('Select all on this page')} disabled={disabled || !filtered.length}
                                        checked={allChecked || (selected.length ? 'indeterminate' : false)}
                                        onCheckedChange={() => setSelection(allChecked ? [] : visibleIds)} />
                                </th>}
                                <th className="w-12 px-4 py-3 font-medium">{$ui('No.')}</th>
                                <th className="px-4 py-3 font-medium">{$ui('Name')}</th>
                                <th className="px-4 py-3 font-medium">{$ui('Remark')}</th>
                                <th className="w-28 px-4 py-3 font-medium">{$ui('Status')}</th>
                                <th className="relative w-14 px-4 py-3">
                                    <span className="sr-only">{$ui('Actions')}</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((type, index) => (
                                <tr key={type.id} className="border-b border-border last:border-b-0 hover:bg-accent/40">
                                    {canManage && <td className="px-4">
                                        <Checkbox aria-label={$ui('Select {{value0}}', { value0: type.name })} disabled={disabled}
                                            checked={selected.includes(type.id)}
                                            onCheckedChange={(checked) => setSelection((current) =>
                                                checked ? [...current, type.id] : current.filter((id) => id !== type.id),
                                            )} />
                                    </td>}
                                    <td className="px-4 py-3">{index + 1}</td>
                                    <td className="min-w-40 px-4 py-3 font-medium">{type.name}</td>
                                    <td className="min-w-40 px-4 py-3 whitespace-pre-wrap break-words">
                                        {type.remark || '—'}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] ${type.status === 'Active' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-border bg-muted text-muted-foreground'}`}
                                        >
                                            {$ui(type.status)}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <button
                                                    type="button"
                                                    disabled={saving}
                                                    aria-label={`${$ui('Actions')}: ${type.name}`}
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                >
                                                    <i className="ri-more-2-fill text-lg" aria-hidden="true" />
                                                </button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem
                                                    onSelect={() => openDetail(type.id)}
                                                >
                                                    <i className="ri-eye-line" aria-hidden="true" />
                                                    {$ui('View')}
                                                </DropdownMenuItem>
                                                {canManage && (
                                                    <>
                                                        <DropdownMenuItem
                                                            onSelect={() => setModal({ item: type })}
                                                        >
                                                            <i className="ri-edit-line" aria-hidden="true" />
                                                            {$ui('Edit')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                void update({
                                                                    ...type,
                                                                    status:
                                                                        type.status === 'Active'
                                                                            ? 'Inactive'
                                                                            : 'Active',
                                                                })
                                                            }
                                                        >
                                                            <i className="ri-forbid-line" aria-hidden="true" />
                                                            {$ui(type.status === 'Active' ? 'Disable' : 'Enable')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                                                            disabled={disabled}
                                                            onSelect={() => void remove([type.id], type.name)}
                                                        >
                                                            <i className="ri-delete-bin-line" aria-hidden="true" />
                                                            {$ui('Delete')}
                                                        </DropdownMenuItem>
                                                    </>
                                                )}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </td>
                                </tr>
                            ))}
                            {ready && !filtered.length && (
                                <tr>
                                    <td colSpan={canManage ? 6 : 5} className="px-4 py-8 text-center text-muted-foreground">
                                        {$ui('No category types found')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
            {modal && (
                <CategoryTypeModal
                    item={modal.item}
                    saving={saving}
                    onSave={update}
                    onClose={() => setModal(null)}
                />
            )}
        </div>
    );
}
