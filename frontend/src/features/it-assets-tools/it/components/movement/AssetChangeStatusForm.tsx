import { AssetActionLabel } from "../shared/AssetActionLabel";
import { useEffect, useRef, useState } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import { SearchableSelect } from '@/components/SearchableSelect';
import { AssetSelect } from '../shared/AssetSelect';
import { api } from '@/shared/lib/apiClient';
import { toast } from '@/components/Toast';
import type { AssetHistoryEvent, Branch, ITAsset } from '../../types';
import type { AssetStatusTypeSettings } from '../../hooks/useAssetFormOptions';
import { warrantyToday } from '../../warrantyDates';
import { personName } from '../assignments/assignmentRecords';
import { assetStatusConfig } from '../../assetStatuses';
import { AssetSummaryCard } from './AssetSummaryCard';
import { uploadFileToS3 } from '@/lib/s3-storage';
import { AssetDocumentSubsection } from '../modals/AssetModalAttachmentSection';
import {
    AssignmentFieldRow,
    AssignmentFormHeader,
    AssignmentFormSection,
    formField,
    formTextarea,
} from '../assignments/assignmentFormLayout';

interface Props {
    assets: ITAsset[];
    editing?: AssetHistoryEvent;
    canEditDestination?: boolean;
    branches: Branch[];
    onClose: () => void;
    onSaved: () => Promise<void>;
}

type Site = { id: string; name: string; branch_id: string };

/**
 * Asset Change Status, following the employee "Create Change Status" page:
 * asset + serial number, change status type, effective date, business unit and site.
 * Assigned assets can change status too; the holder stays assigned and only BU and site change.
 */
export function AssetChangeStatusForm({ assets, branches, onClose, onSaved, editing, canEditDestination = true }: Props) {
    const $ui = useUiText();
    const [assetId, setAssetId] = useState(editing?.entity_id || '');
    const asset = assets.find((item) => item.id === assetId);
    const [typeId, setTypeId] = useState(editing?.metadata?.status_type_id || '');
    const [date, setDate] = useState(() => editing?.metadata?.effective_date || warrantyToday());
    const [branchId, setBranchId] = useState(editing?.metadata?.to_branch_id || '');
    const [site, setSite] = useState(editing?.metadata?.to_site || '');
    const [remark, setRemark] = useState(editing?.metadata?.remark || '');
    const [attachments, setAttachments] = useState<Array<{ name: string; url: string }>>(editing?.metadata?.attachments || []);
    const [uploading, setUploading] = useState(false);
    const uploadPending = useRef(false);
    const [types, setTypes] = useState<AssetStatusTypeSettings['statusTypes']>([]);
    const [sites, setSites] = useState<Site[]>([]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const pending = useRef(false);
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => heading.current?.focus(), []);

    useEffect(() => {
        let active = true;
        api.get<AssetStatusTypeSettings>('/it/assets/status-types')
            .then((data) => active && setTypes(data.statusTypes.filter((item) => item.status === 'Active' || item.id === editing?.metadata?.status_type_id)))
            .catch(() => active && setError($ui('Could not load change status types.')));
        return () => { active = false; };
    }, [$ui, editing?.metadata?.status_type_id]);
    useEffect(() => {
        if (!branchId) { setSites([]); return; }
        let active = true;
        api.get<Site[]>(`/reference/work-locations?${new URLSearchParams({ branchId })}`)
            .then((data) => active && setSites(data.filter((item) => item.branch_id === branchId)))
            .catch(() => active && setSites([]));
        return () => { active = false; };
    }, [branchId]);

    const chooseAsset = (id: string) => {
        setAssetId(id);
        const next = assets.find((item) => item.id === id);
        setBranchId(next?.branch_id ?? '');
        setSite('');
        setError('');
    };
    const currentBranch = branches.find((branch) => branch.id === asset?.branch_id)?.name;
    const unchanged = !!asset && branchId === asset.branch_id && site === (asset.site ?? '');
    const ready = !!asset && !!typeId && !!date && !!branchId && !!site && (!!editing || !unchanged) && !uploading;

    const uploadAttachments = async (files: File[]) => {
        if (uploadPending.current || pending.current) return;
        if (attachments.length + files.length > 10) {
            setError($ui('Maximum 10 attachments allowed.'));
            return;
        }
        uploadPending.current = true;
        setUploading(true);
        setError('');
        const uploaded: Array<{ name: string; url: string }> = [];
        const failed: string[] = [];
        try {
            for (const file of files) {
                try {
                    const result = await uploadFileToS3(file, { purpose: 'asset-movement', ownerId: asset?.id ?? null });
                    uploaded.push({ name: result.name, url: result.url });
                } catch { failed.push(file.name); }
            }
            setAttachments(previous => [...previous, ...uploaded]);
            if (failed.length) setError(`${$ui('Upload Failed')}: ${failed.join(', ')}`);
        } finally {
            uploadPending.current = false;
            setUploading(false);
        }
    };

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!asset || !ready || pending.current || uploadPending.current) {
            if (unchanged) setError($ui('Choose a different business unit or site'));
            return;
        }
        pending.current = true;
        setSaving(true);
        setError('');
        try {
            const payload = {
                type_id: typeId,
                effective_date: date,
                branch_id: branchId,
                site,
                ...(remark.trim() ? { remark: remark.trim() } : {}),
                attachments,
            };
            if (editing) await api.patch(`/it/assets/transfers/${encodeURIComponent(editing.id)}`, {
                ...payload, expected_revision: editing.revision || editing.id,
            });
            else await api.post('/it/assets/transfers', {
                asset_id: asset.id,
                ...payload, expected_branch_id: asset.branch_id ?? null,
            });
            toast($ui('Saved'), $ui('Asset status changed.'), 'success');
            await onSaved();
            onClose();
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : $ui('Could not change asset status.'));
        } finally {
            pending.current = false;
            setSaving(false);
        }
    };

    return (
        <div className="asset-page-enter min-w-0 space-y-5">
            <AssignmentFormHeader title={editing ? "Edit Transfer" : "Asset Change Status"} onBack={onClose} disabled={saving || uploading} headingRef={heading} />
            <form onSubmit={submit} noValidate aria-busy={saving || uploading} className="min-w-0 space-y-5">
                <fieldset disabled={saving || uploading} className="min-w-0 space-y-5">
                    <AssignmentFormSection title="ASSET INFO" id="asset-change-status-asset">
                        <div className="space-y-[14px]">
                            <AssignmentFieldRow label="Asset" htmlFor="asset-change-status-asset-select" required>
                                <SearchableSelect
                                    id="asset-change-status-asset-select"
                                    required
                                    disabled={!!editing}
                                    value={assetId}
                                    onChange={chooseAsset}
                                    placeholder={$ui('Search by asset name or serial number...')}
                                    options={assets.map((item) => {
                                        const model = item.branch_model?.trim() || item.name;
                                        // Searchable by asset name/model, tag, serial number, brand, category and site.
                                        return {
                                            value: item.id,
                                            label: `${model}${item.asset_tag ? ` · ${item.asset_tag}` : ''}`,
                                            sublabel: [
                                                item.serial_number && `${$ui('Serial Number')}: ${item.serial_number}`,
                                                item.name && item.name !== model ? item.name : '',
                                                item.brand?.trim() && item.brand.trim() !== '—' ? item.brand.trim() : '',
                                                item.category,
                                                item.site,
                                            ].filter(Boolean).join(' · '),
                                        };
                                    })}
                                />
                            </AssignmentFieldRow>
                        </div>
                        {asset && (
                            <div className="mt-5 border-t border-border pt-5">
                                <AssetSummaryCard
                                    key={asset.id}
                                    asset={asset}
                                    extraFields={[
                                        ['Business Unit (BU)', currentBranch],
                                        ['Location', asset.site],
                                        ['Category', [asset.category, asset.type].filter(Boolean).join(' / ')],
                                        ['Status', $ui(assetStatusConfig({ ...asset, status: asset.employee_id ? 'active' : asset.status }).label)],
                                    ]}
                                    footer={
                                        <p className="text-sm">
                                            <span className="text-muted-foreground">{$ui('Current holder')}: </span>
                                            <span className="font-medium">
                                                {asset.employee_id ? personName(asset.employees) || $ui('Unknown') : $ui('Unassigned')}
                                            </span>
                                            {asset.employee_id && (
                                                <span className="ml-2 text-xs text-muted-foreground">
                                                    {$ui('Stays assigned; only BU and site change.')}
                                                </span>
                                            )}
                                        </p>
                                    }
                                />
                            </div>
                        )}
                    </AssignmentFormSection>
                    <AssignmentFormSection title="CHANGE STATUS INFO" id="asset-change-status-info">
                        {editing && !canEditDestination && <p className="mb-4 text-sm text-muted-foreground">{$ui('Only the latest transfer can change destination. Other details can still be edited.')}</p>}
                        <div className="space-y-[14px]">
                            <AssignmentFieldRow label="Change Status Type" htmlFor="asset-change-status-type" required>
                                <AssetSelect id="asset-change-status-type" required value={typeId} onChange={(event) => setTypeId(event.target.value)} className="w-full max-w-md">
                                    <option value="">{$ui('Select change status type')}</option>
                                    {types.map((item) => <option key={item.id} value={item.id}>{$ui(item.name)}</option>)}
                                </AssetSelect>
                            </AssignmentFieldRow>
                            <AssignmentFieldRow label="Effective Date" htmlFor="asset-change-status-date" required>
                                <div className="w-full max-w-md">
                                    <DatePickerDMY id="asset-change-status-date" required value={date}
                                        onChange={setDate} className={`${formField} pr-9`} />
                                </div>
                            </AssignmentFieldRow>
                            <AssignmentFieldRow label="Business Unit (BU)" htmlFor="asset-change-status-bu" required>
                                <AssetSelect
                                    id="asset-change-status-bu"
                                    required
                                    value={branchId}
                                    disabled={!!editing && !canEditDestination}
                                    onChange={(event) => { setBranchId(event.target.value); setSite(''); }}
                                    className="w-full max-w-md"
                                >
                                    <option value="">{$ui('Select business unit')}</option>
                                    {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                                </AssetSelect>
                            </AssignmentFieldRow>
                            <AssignmentFieldRow label="Site" htmlFor="asset-change-status-site" required>
                                <AssetSelect id="asset-change-status-site" required value={site} onChange={(event) => setSite(event.target.value)} disabled={!branchId || (!!editing && !canEditDestination)} className="w-full max-w-md">
                                    <option value="">{$ui(branchId && !sites.length ? 'No sites configured for this business unit.' : 'Select site')}</option>
                                    {site && !sites.some(item => item.name === site) && <option value={site}>{site}</option>}
                                    {sites.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
                                </AssetSelect>
                            </AssignmentFieldRow>
                            <AssignmentFieldRow label="Remark" htmlFor="asset-change-status-remark" alignTop>
                                <textarea
                                    id="asset-change-status-remark"
                                    rows={3}
                                    maxLength={2000}
                                    value={remark}
                                    onChange={(event) => setRemark(event.target.value)}
                                    placeholder={$ui('Remark')}
                                    className={`${formTextarea} max-w-md`}
                                />
                            </AssignmentFieldRow>
                        </div>
                    </AssignmentFormSection>
                    <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
                        <AssetDocumentSubsection documents={attachments} uploading={uploading}
                            accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.xls,.xlsx,.csv"
                            onSelect={files => void uploadAttachments(files)}
                            onRemove={url => setAttachments(previous => previous.filter(item => item.url !== url))} />
                    </div>
                </fieldset>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <div className="flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 pr-20 shadow-xs dark:border-border dark:bg-card sm:pl-6 sm:pr-24">
                    <button type="button" disabled={saving || uploading} onClick={onClose} className="inline-flex min-h-12 min-w-32 items-center justify-center rounded-lg border border-input bg-muted px-6 py-3 text-base font-medium disabled:opacity-50">
                        {$ui('Cancel')}
                    </button>
                    <button type="submit" disabled={saving || !ready} className="inline-flex min-h-12 min-w-32 items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-base font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">
                        <AssetActionLabel loading={saving}>{$ui('Save')}</AssetActionLabel>
                    </button>
                </div>
            </form>
        </div>
    );
}
