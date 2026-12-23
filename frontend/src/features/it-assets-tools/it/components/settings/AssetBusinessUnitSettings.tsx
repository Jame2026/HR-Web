import { AssetActionLabel } from "../shared/AssetActionLabel";
import { AssetExportMenu } from "../assets/AssetExportMenu";
import { exportAssetRows } from "../../exportUtils";
import { useRef, useState, type FormEvent } from 'react';
import { toast } from '@/components/Toast';
import { useUiText } from '@/hooks/useUiText';
import { api } from '@/shared/lib/apiClient';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/shared/components/ui/dropdown-menu';
import { organizationMutation } from '@/features/organization/branches/services/organizationApi';
import type { Branch } from '../../types';
import { AssetSectionAction, AssetSectionHeader } from '../shared/AssetSectionHeader';

type BranchDetail = Branch & { location?: string | null; status?: string | null; employee_count?: number };
type Mode = 'create' | 'edit' | 'view' | 'delete';

export function AssetBusinessUnitSettings({ branches, onCreated, onChanged }: {
    branches: Branch[];
    onCreated: (id: string) => void;
    onChanged: () => void;
}) {
    const tx = useUiText();
    const [mode, setMode] = useState<Mode | null>(null);
    const [target, setTarget] = useState<BranchDetail | null>(null);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const pending = useRef(false);
    const detailRequest = useRef(0);

    async function open(next: Mode, branch?: Branch) {
        setError('');
        setMode(next);
        setTarget(branch ?? null);
        if (!branch || next === 'create') return;
        const request = ++detailRequest.current;
        setLoadingDetail(true);
        try {
            const data = await api.get<{ branches: BranchDetail[] }>('/organization/branches');
            if (request !== detailRequest.current) return;
            const found = data.branches.find((item) => item.id === branch.id);
            if (found) setTarget(found);
        } catch {
            // Details are optional; the dialog still works with the name only.
        } finally {
            if (request === detailRequest.current) setLoadingDetail(false);
        }
    }

    function close() {
        if (pending.current) return;
        detailRequest.current++;
        setMode(null);
        setLoadingDetail(false);
    }

    async function run(action: () => Promise<void>, fallback: string) {
        if (pending.current) return;
        pending.current = true;
        setSaving(true);
        setError('');
        try {
            await action();
            pending.current = false;
            close();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : tx(fallback));
        } finally {
            pending.current = false;
            setSaving(false);
        }
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const name = String(form.get('name') ?? '').trim();
        const location = String(form.get('location') ?? '').trim();
        if (!name || !location) return;
        if (mode === 'edit' && target) {
            void run(async () => {
                await organizationMutation<Branch>('put', `/organization/branches/${target.id}`, { name, location });
                toast(tx('Success'), tx('BU updated successfully'), 'success');
                onChanged();
            }, 'Failed to update BU');
        } else {
            void run(async () => {
                const created = await organizationMutation<Branch>('post', '/organization/branches', {
                    name, location, company_name: name, status: 'active',
                });
                toast(tx('Success'), tx('BU created successfully'), 'success');
                onCreated(created.id);
            }, 'Failed to create BU');
        }
    }

    function remove() {
        if (!target) return;
        void run(async () => {
            await organizationMutation('delete', `/organization/branches/${target.id}`);
            toast(tx('Success'), tx('BU deleted successfully'), 'success');
            onChanged();
        }, 'Failed to delete BU');
    }

    const inputClass = 'block w-full rounded-lg border border-input bg-background px-3 py-2 disabled:opacity-60';
    const formOpen = mode === 'create' || mode === 'edit';

    return (
        <div className="min-w-0 w-full space-y-4">
        <AssetSectionHeader
            title={tx('Business Unit (BU)')}
            action={<AssetSectionAction label={tx('Create BU')} onClick={() => void open('create')} />}
        />
        <section className="asset-directory" aria-label={tx('Business Unit (BU)')}>
            <div className="asset-directory-toolbar flex items-center justify-end gap-3">
                <AssetExportMenu disabled={!branches.length} onExport={(format) => exportAssetRows(
                    branches.map((branch) => ({ Name: branch.name })), "asset_business_units", format,
                )} />
            </div>
            {branches.length > 0 && (
                <ul className="divide-y divide-border">
                    {branches.map((branch) => (
                        <li key={branch.id} className="flex items-center justify-between gap-3 px-5 py-2 text-sm transition-colors hover:bg-accent/40">
                            <span className="min-w-0 break-words">{branch.name}</span>
                            <DropdownMenu modal={false}>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        type="button"
                                        aria-label={`${tx('More options')}: ${branch.name}`}
                                        className="grid size-8 flex-none place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[state=open]:bg-muted data-[state=open]:text-foreground"
                                    >
                                        <i className="ri-more-2-fill text-lg" aria-hidden="true" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent data-asset-popup="" align="end" className="min-w-36">
                                    <DropdownMenuItem onSelect={() => void open('view', branch)}>
                                        <i className="ri-eye-line" aria-hidden="true" />
                                        {tx('View')}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => void open('edit', branch)}>
                                        <i className="ri-edit-line" aria-hidden="true" />
                                        {tx('Edit')}
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        onSelect={() => void open('delete', branch)}
                                        className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                                    >
                                        <i className="ri-delete-bin-line" aria-hidden="true" />
                                        {tx('Delete')}
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </li>
                    ))}
                </ul>
            )}
            {!branches.length && (
                <p className="px-5 py-8 text-center text-xs text-muted-foreground">{tx('No records found')}</p>
            )}
        </section>

            <Dialog open={formOpen} onOpenChange={(next) => { if (!next) close(); }}>
                <DialogContent data-asset-popup="" className="sm:max-w-md">
                    <DialogTitle>{tx(mode === 'edit' ? 'Edit BU' : 'Create BU')}</DialogTitle>
                    <DialogDescription className="sr-only">{tx('Business Unit (BU) Management')}</DialogDescription>
                    <form
                        key={`${mode}-${target?.id ?? 'new'}-${loadingDetail ? 'loading' : 'ready'}`}
                        onSubmit={submit}
                        className="space-y-4"
                    >
                        <label className="block space-y-1 text-sm">
                            <span>{tx('Name')} <span className="text-destructive" aria-hidden="true">*</span></span>
                            <input name="name" required maxLength={200} pattern=".*\S.*" disabled={saving || (mode === 'edit' && loadingDetail)} defaultValue={mode === 'edit' ? target?.name ?? '' : ''} className={inputClass} />
                        </label>
                        <label className="block space-y-1 text-sm">
                            <span>{tx('Location / City')} <span className="text-destructive" aria-hidden="true">*</span></span>
                            <input
                                name="location"
                                required
                                maxLength={2000}
                                pattern=".*\S.*"
                                disabled={saving || (mode === 'edit' && loadingDetail)}
                                placeholder={mode === 'edit' && loadingDetail ? tx('Loading...') : undefined}
                                defaultValue={mode === 'edit' ? target?.location ?? '' : ''}
                                className={inputClass}
                            />
                        </label>
                        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                        <div className="flex justify-end gap-2">
                            <button type="button" disabled={saving} onClick={close} className="rounded-lg border border-input px-4 py-2 text-sm">{tx('Cancel')}</button>
                            <button type="submit" disabled={saving || (mode === 'edit' && loadingDetail)} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60">
                                <AssetActionLabel loading={saving}>{tx(mode === 'edit' ? 'Save Changes' : 'Create BU')}</AssetActionLabel>
                            </button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={mode === 'view'} onOpenChange={(next) => { if (!next) close(); }}>
                <DialogContent data-asset-popup="" className="sm:max-w-md">
                    <DialogTitle>{tx('BU Details')}</DialogTitle>
                    <DialogDescription className="sr-only">{tx('Business Unit (BU) Management')}</DialogDescription>
                    <dl className="space-y-3 text-sm">
                        {[
                            ['Name', target?.name],
                            ['Location / City', target?.location],
                            ['Status', target?.status ? tx(target.status.charAt(0).toUpperCase() + target.status.slice(1)) : null],
                            ['Employees', target?.employee_count == null ? null : String(target.employee_count)],
                        ].map(([label, value]) => (
                            <div key={label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
                                <dt className="text-muted-foreground">{tx(label ?? '')}</dt>
                                <dd className="min-w-0 break-words">{value || (loadingDetail ? tx('Loading...') : '—')}</dd>
                            </div>
                        ))}
                    </dl>
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={close} className="rounded-lg border border-input px-4 py-2 text-sm">{tx('Close')}</button>
                        <button type="button" onClick={() => setMode('edit')} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
                            {tx('Edit')}
                        </button>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={mode === 'delete'} onOpenChange={(next) => { if (!next) close(); }}>
                <DialogContent data-asset-popup="" className="max-w-sm sm:left-auto sm:right-[clamp(16px,3vw,48px)] sm:translate-x-0 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-2xl">
                    <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        <i className="ri-error-warning-line text-lg text-destructive" aria-hidden="true" />
                        {tx('Confirm action')}
                    </div>
                    <DialogTitle className="text-base font-semibold text-foreground">{tx('Delete this record?')}</DialogTitle>
                    <DialogDescription className="text-sm leading-6 text-muted-foreground">
                        {tx('Are you sure you want to delete "{{value0}}"? This cannot be undone.', { value0: target?.name ?? '' })}
                    </DialogDescription>
                    {!!target?.employee_count && (
                        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300">
                            {tx('This BU still has {{value0}} employee(s) assigned.', { value0: target.employee_count })}
                        </p>
                    )}
                    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                    <div className="mt-2 flex gap-2 max-[360px]:flex-col">
                        <button type="button" disabled={saving} onClick={close} className="min-h-10 flex-1 rounded-md border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50">{tx('Cancel')}</button>
                        <button type="button" disabled={saving} onClick={remove} className="min-h-10 flex-1 rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50">
                            <AssetActionLabel loading={saving}>{tx('Delete')}</AssetActionLabel>
                        </button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
