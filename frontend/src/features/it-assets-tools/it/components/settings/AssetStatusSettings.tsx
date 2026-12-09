import { AssetActionLabel } from "../shared/AssetActionLabel";
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/shared/lib/apiClient';
import { useUiText } from '@/hooks/useUiText';
import { toast } from '@/components/Toast';
import { confirmAction } from '@/shared/components/ui/confirmation';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/components/ui/dropdown-menu';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { AssetSelect } from '../shared/AssetSelect';
import { ASSET_STATUS_COLORS, ASSET_STATUS_HEX, assetStatusColorStyle } from '../../assetStatuses';
import type { AssetStatusColor, AssetStatusDefinition, AssetSystemState } from '../../types';

type Form = { name: string; system_state: AssetSystemState; color: AssetStatusColor; is_active: boolean };
const EMPTY: Form = { name: '', system_state: 'inventory', color: 'blue', is_active: true };

export function AssetStatusSettings({ canManage, onChanged }: { canManage: boolean; onChanged?: () => void | Promise<void> }) {
    const t = useUiText();
    const [items, setItems] = useState<AssetStatusDefinition[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('all');
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<AssetStatusDefinition | null>(null);
    const [form, setForm] = useState<Form>(EMPTY);
    const [saving, setSaving] = useState(false);
    const request = useRef(0);
    const pending = useRef(false);
    const reload = useCallback(async () => {
        const current = ++request.current;
        setLoading(true);
        setError('');
        try {
            const data = await api.get<AssetStatusDefinition[]>('/it/assets/statuses');
            if (current === request.current) setItems(data);
        } catch (failure) {
            if (current === request.current) setError(failure instanceof Error ? failure.message : 'Failed to load asset statuses');
        } finally { if (current === request.current) setLoading(false); }
    }, []);
    const cancelPending = useCallback(() => { request.current++; }, []);
    useEffect(() => { void reload(); return cancelPending; }, [reload, cancelPending]);
    const perform = async (operation: () => Promise<unknown>, close = false) => {
        if (!canManage || pending.current) return;
        pending.current = true;
        setSaving(true);
        try {
            if (await operation() === false) return;
            if (close) setOpen(false);
            await reload();
            await onChanged?.();
            toast(t('Saved'), t('Asset statuses updated'), 'success');
        } catch (failure) {
            toast(t('Error'), failure instanceof Error ? failure.message : t('Failed to save asset status'), 'error');
        } finally { pending.current = false; setSaving(false); }
    };
    const edit = (item: AssetStatusDefinition | null) => {
        setEditing(item);
        setForm(item ? { name: item.name, system_state: item.system_state, color: item.color, is_active: item.is_active } : EMPTY);
        setOpen(true);
    };
    const save = () => perform(() => editing
        ? api.put(`/it/assets/statuses/${editing.id}`, { ...form, version: editing.version })
        : api.post('/it/assets/statuses', form), true);
    const toggle = (item: AssetStatusDefinition) => perform(() => api.put(`/it/assets/statuses/${item.id}`, {
        name: item.name, system_state: item.system_state, color: item.color, is_active: !item.is_active, version: item.version,
    }));
    const remove = (item: AssetStatusDefinition) => perform(async () => {
        if (!await confirmAction(t('Delete this asset status? Statuses used by assets must be deactivated instead.'))) return false;
        await api.delete(`/it/assets/statuses/${item.id}?version=${item.version}`);
    });
    const visible = items.filter(item => (!search.trim() || item.name.toLowerCase().includes(search.trim().toLowerCase())) &&
        (filter === 'all' || item.is_active === (filter === 'active')));
    const hexColor = form.color.startsWith('#') ? form.color : ASSET_STATUS_HEX[form.color] || form.color;
    const preview = assetStatusColorStyle(form.color);
    const button = 'inline-flex items-center justify-center gap-2 rounded-lg border border-input px-3 py-2 text-sm disabled:opacity-50';
    return <section className="space-y-4" aria-label={t('Asset Status')}>
        <div className="flex items-center justify-between gap-3"><h2 className="text-xl">{t('Asset Status')}</h2>
            {canManage && <button type="button" className={`${button} bg-primary text-primary-foreground`} disabled={saving || loading || !!error} onClick={() => edit(null)}><i className="ri-add-line" aria-hidden="true" />{t('Create Asset Status')}</button>}
        </div>
        <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="flex flex-wrap gap-3 border-b border-border p-4">
                <AssetSelect aria-label={t('Active Status')} value={filter} onChange={event => setFilter(event.target.value)} className="w-40"><option value="all">{t('All Statuses')}</option><option value="active">{t('Active')}</option><option value="inactive">{t('Inactive')}</option></AssetSelect>
                <input aria-label={t('Search asset statuses')} placeholder={t('Search...')} value={search} onChange={event => setSearch(event.target.value)} className="min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm" />
            </div>
            {error ? <div role="alert" className="flex gap-3 p-4 text-sm text-destructive">{error}<button type="button" onClick={() => void reload()} className="underline">{t('Retry')}</button></div> :
                <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{['Name', 'Status', 'Actions'].map(label => <th key={label} className={`px-5 py-3 font-medium ${label === 'Actions' ? 'w-20 text-right' : ''}`}>{t(label)}</th>)}</tr></thead>
                    <tbody>{loading ? [0, 1, 2].map(row => <tr key={row}><td colSpan={3} className="p-4"><Skeleton className="h-6 w-full" /></td></tr>) : visible.map(item => {
                        const color = assetStatusColorStyle(item.color);
                        return <tr key={item.id} className="border-t border-border"><td className="px-5 py-4"><span style={color.style} className={`inline-flex items-center gap-2 rounded border px-2 py-1 text-xs ${color.bg} ${color.text} ${color.border}`}><span style={color.dotStyle} className={`h-1.5 w-1.5 rounded-full ${color.dot}`} />{item.name}</span>{item.is_system && <span className="ml-2 text-xs text-muted-foreground">{t('System')}</span>}</td>
                            <td className="px-5 py-4">{t(item.is_active ? 'Active' : 'Inactive')}</td>
                            <td className="w-20 px-5 py-4 text-right">{canManage && <DropdownMenu modal={false}><DropdownMenuTrigger asChild><button type="button" className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-muted" disabled={saving} aria-label={`${t('Actions')}: ${item.name}`}><i className="ri-more-2-fill text-lg" aria-hidden="true" /></button></DropdownMenuTrigger>
                                <DropdownMenuContent data-asset-popup="" align="end"><DropdownMenuItem onSelect={() => edit(item)}>{t('Edit')}</DropdownMenuItem><DropdownMenuItem disabled={item.is_system} onSelect={() => void toggle(item)}>{t(item.is_active ? 'Deactivate' : 'Activate')}</DropdownMenuItem><DropdownMenuItem disabled={item.is_system} className="text-destructive" onSelect={() => void remove(item)}>{t('Delete')}</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}</td></tr>;
                    })}{!loading && !visible.length && <tr><td colSpan={3} className="p-8 text-center text-muted-foreground">{t('No records found')}</td></tr>}</tbody></table></div>}
        </div>
        <Dialog open={open} onOpenChange={next => { if (!saving) setOpen(next); }}><DialogContent data-asset-dialog="" className="asset-status-dialog">
            <DialogHeader><DialogTitle>{t(editing ? 'Edit Asset Status' : 'Create Asset Status')}</DialogTitle></DialogHeader>
            <form onSubmit={event => { event.preventDefault(); void save(); }} className="space-y-4"><fieldset disabled={saving} className="space-y-4">
                <div><label htmlFor="asset-status-name" className="mb-1 block text-sm">{t('Name')} *</label><input id="asset-status-name" required maxLength={100} value={form.name} onChange={event => setForm(previous => ({ ...previous, name: event.target.value }))} className="w-full border border-input bg-background px-3 py-2 text-sm" /></div>
                <div><span id="asset-status-color-label" className="mb-2 block text-sm">{t('Color Preset')}</span>
                    <div role="group" aria-labelledby="asset-status-color-label" className="flex flex-wrap gap-2">
                        {Object.entries(ASSET_STATUS_COLORS).map(([color, colors]) => <button key={color} type="button"
                            aria-pressed={form.color === color}
                            onClick={() => setForm(previous => ({ ...previous, color: color as AssetStatusColor }))}
                            className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${colors.bg} ${colors.text} ${colors.border} ${form.color === color ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}>
                            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ASSET_STATUS_HEX[color] }} />
                            {t(color.charAt(0).toUpperCase() + color.slice(1))}
                        </button>)}
                        <button type="button" aria-pressed={form.color.startsWith('#')} onClick={() => setForm(previous => ({ ...previous, color: hexColor as AssetStatusColor }))}
                            className={`inline-flex min-h-9 items-center gap-2 rounded-full border border-input bg-background px-3 py-1.5 text-xs font-medium ${form.color.startsWith('#') ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}>
                            <i className="ri-palette-line" aria-hidden="true" />{t('Custom Color')}
                        </button>
                    </div>
                </div>
                <div><label htmlFor="asset-status-hex" className="mb-1 block text-sm">{t('Color Code (HEX)')}</label><div className="flex items-center gap-3">
                    <input type="color" aria-label={t('Badge color picker')} value={/^#[0-9a-fA-F]{6}$/.test(hexColor) ? hexColor : '#2563eb'} onChange={event => setForm(previous => ({ ...previous, color: event.target.value as AssetStatusColor }))} className="h-10 w-12 shrink-0 cursor-pointer border border-input bg-background p-1" />
                    <input id="asset-status-hex" value={hexColor} required pattern="#[0-9a-fA-F]{6}" maxLength={7} placeholder="#102A43" onChange={event => setForm(previous => ({ ...previous, color: event.target.value as AssetStatusColor }))} className="min-w-0 flex-1 border border-input bg-background px-3 py-2 font-mono text-sm" />
                </div></div>
                <span aria-label={t('Badge Preview')} style={preview.style} className={`inline-flex items-center rounded border px-2 py-1 text-xs ${preview.bg} ${preview.text} ${preview.border}`}>{form.name || t('Preview')}</span>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} disabled={!!editing?.is_system} onChange={event => setForm(previous => ({ ...previous, is_active: event.target.checked }))} />{t('Active')}</label>
            </fieldset><div className="flex justify-end gap-2"><button type="button" className={button} disabled={saving} onClick={() => setOpen(false)}>{t('Cancel')}</button><button type="submit" className={`${button} bg-primary text-primary-foreground`} disabled={saving || !canManage}><AssetActionLabel loading={saving}>{t('Save')}</AssetActionLabel></button></div></form>
        </DialogContent></Dialog>
    </section>;
}
