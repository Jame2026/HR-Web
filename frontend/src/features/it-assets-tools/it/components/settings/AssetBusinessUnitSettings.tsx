import { AssetExportMenu } from "../assets/AssetExportMenu";
import { exportAssetRows } from "../../exportUtils";
import { useRef, useState, type FormEvent } from 'react';
import { toast } from '@/components/Toast';
import { useUiText } from '@/hooks/useUiText';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/components/ui/dialog';
import { organizationMutation } from '@/features/organization/branches/services/organizationApi';
import type { Branch } from '../../types';

export function AssetBusinessUnitSettings({ branches, onCreated }: {
    branches: Branch[];
    onCreated: (id: string) => void;
}) {
    const tx = useUiText();
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const pending = useRef(false);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending.current) return;
        const form = new FormData(event.currentTarget);
        const name = String(form.get('name') ?? '').trim();
        const location = String(form.get('location') ?? '').trim();
        if (!name || !location) return;
        pending.current = true;
        setSaving(true);
        setError('');
        try {
            const created = await organizationMutation<Branch>('post', '/organization/branches', {
                name, location, company_name: name, status: 'active',
            });
            toast(tx('Success'), tx('BU created successfully'), 'success');
            setOpen(false);
            onCreated(created.id);
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : tx('Failed to create BU'));
        } finally {
            pending.current = false;
            setSaving(false);
        }
    }

    return (
        <section className="asset-directory">
            <div className="asset-directory-title flex items-center justify-between gap-3">
                <h2>{tx('Business Unit (BU)')}</h2>
                <AssetExportMenu disabled={!branches.length} onExport={(format) => exportAssetRows(
                    branches.map((branch) => ({ Name: branch.name })), "asset_business_units", format,
                )} />
                <button type="button" className="asset-directory-create bg-primary text-primary-foreground" onClick={() => {
                    setError('');
                    setOpen(true);
                }}>
                    <i className="ri-add-line" aria-hidden="true" />
                    {tx('Create BU')}
                </button>
            </div>
            {branches.length > 0 && (
                <ul className="divide-y divide-border">
                    {branches.map((branch) => <li key={branch.id} className="px-5 py-3 text-sm">{branch.name}</li>)}
                </ul>
            )}
            <Dialog open={open} onOpenChange={(next) => { if (!pending.current) setOpen(next); }}>
                <DialogContent className="sm:max-w-md">
                    <DialogTitle>{tx('Create BU')}</DialogTitle>
                    <DialogDescription className="sr-only">{tx('Business Unit (BU) Management')}</DialogDescription>
                    <form onSubmit={submit} className="space-y-4">
                        <label className="block space-y-1 text-sm">
                            <span>{tx('Name')} <span className="text-destructive" aria-hidden="true">*</span></span>
                            <input name="name" required maxLength={200} pattern=".*\S.*" disabled={saving} className="block w-full rounded-lg border border-input bg-background px-3 py-2" />
                        </label>
                        <label className="block space-y-1 text-sm">
                            <span>{tx('Location / City')} <span className="text-destructive" aria-hidden="true">*</span></span>
                            <input name="location" required maxLength={2000} pattern=".*\S.*" disabled={saving} className="block w-full rounded-lg border border-input bg-background px-3 py-2" />
                        </label>
                        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                        <div className="flex justify-end gap-2">
                            <button type="button" disabled={saving} onClick={() => setOpen(false)} className="rounded-lg border border-input px-4 py-2 text-sm">{tx('Cancel')}</button>
                            <button type="submit" disabled={saving} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60">{tx(saving ? 'Saving...' : 'Create BU')}</button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </section>
    );
}
