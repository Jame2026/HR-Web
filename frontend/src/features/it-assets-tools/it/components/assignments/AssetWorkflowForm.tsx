import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { SearchableSelect } from '@/components/SearchableSelect';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/shared/lib/apiClient';
import { useUiText } from '@/hooks/useUiText';
import { uploadFileToS3 } from '@/lib/s3-storage';
import type { AssetFormState, Branch, ITAsset, ITAssetAccessScope } from '../../types';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import { AssetModalFormFields } from '../modals/AssetModalFormFields';
import { AssetModalAdditionalFields } from '../modals/AssetModalAdditionalFields';
import { useAssetFormOptions } from '../../hooks/useAssetFormOptions';
import { INITIAL_ASSET_FORM, type AssetCategoryCardConfig } from '../../constants';
import { assetCategoryId } from '../categories/tab/assetCategoryMembership';
import { purchaseAssetDetails, requestFormForAsset } from '../../requestAssetDetails';
import { RequestAttachments } from './RequestAttachments';

export function AssetWorkflowForm({
    kind,
    branchId,
    assets,
    branches = [],
    accessScope,
    assetId = '',
    onClose,
    onSaved,
}: {
    kind: 'purchase' | 'repair';
    branchId: string;
    assets: ITAsset[];
    branches?: Branch[];
    accessScope?: ITAssetAccessScope;
    assetId?: string;
    onClose: () => void;
    onSaved: () => Promise<void>;
}) {
    const $ui = useUiText();
    const [categories, setCategories] = useState<AssetCategoryCardConfig[]>([]),
        [configured, setConfigured] = useState(false);
    const [selectedAsset, setAsset] = useState(assetId);
    const repairAsset = assets.find((asset) => asset.id === selectedAsset && asset.branch_id === branchId);
    const [form, setForm] = useState<AssetFormState>(() =>
        repairAsset
            ? requestFormForAsset(repairAsset, branchId)
            : { ...INITIAL_ASSET_FORM, branch_id: branchId, purchase_date: '', price: '' },
    );
    const selectedBranchId = form.branch_id;
    const isScoped = accessScope?.tier === 'department_division';
    const scopedOrgOptions = useMemo(() => {
        if (!isScoped) return [];
        const seen = new Set<string>();
        const items: string[] = [];
        for (const name of [...(accessScope?.departments || []), ...(accessScope?.divisions || [])]) {
            const clean = name.trim();
            if (!clean || seen.has(clean.toLowerCase())) continue;
            seen.add(clean.toLowerCase());
            items.push(clean);
        }
        return items;
    }, [isScoped, accessScope?.departments, accessScope?.divisions]);
    const defaultScopedTarget = isScoped
        ? accessScope?.departments.length === 1
            ? accessScope.departments[0]
            : !accessScope?.departments.length && accessScope?.divisions.length === 1
              ? accessScope.divisions[0]
              : ''
        : '';

    const [loadedBranchId, setLoadedBranchId] = useState<string | null>(null);
    const [reason, setReason] = useState(''),
        [date, setDate] = useState('');
    const [requestedFor, setRequestedFor] = useState(defaultScopedTarget),
        [repairWork, setRepairWork] = useState(''),
        [repairAccessories, setRepairAccessories] = useState('');
    const [departments, setDepartments] = useState<Array<{ id: string; name: string; status: string }>>([]);
    const [approvalMode, setApprovalMode] = useState<'AND' | 'OR'>('AND');
    const [context, setContext] = useState({ business_unit: '', requester: '' });
    const [loading, setLoading] = useState(true),
        [saving, setSaving] = useState(false),
        [uploading, setUploading] = useState(false),
        [error, setError] = useState('');
    const [uploadProgress, setUploadProgress] = useState(0);
    const uploadPending = useRef(false);
    const options = useAssetFormOptions(true, selectedBranchId);
    const pending = useRef(false),
        mounted = useRef(true);
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);
    useEffect(() => {
        let cancelled = false;
        setLoadedBranchId(null);
        if (!selectedBranchId) {
            setConfigured(false);
            setCategories([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        setConfigured(false);
        setCategories([]);
        setContext({ business_unit: '', requester: '' });
        setError('');
        setRequestedFor(defaultScopedTarget);
        setDepartments([]);
        Promise.all([
            api.get<{
                categories: AssetCategoryCardConfig[];
                configured: boolean;
                approval_mode?: 'AND' | 'OR';
                business_unit?: string;
                requester?: string;
            }>(`/it/assets/request-options?branchId=${encodeURIComponent(selectedBranchId)}`),
            kind === 'purchase' && !isScoped
                ? api.get<Array<{ id: string; name: string; status: string }>>('/reference/departments')
                : Promise.resolve([]),
        ])
            .then(([result, departmentRows]) => {
                if (!cancelled) {
                    setLoadedBranchId(selectedBranchId);
                    setDepartments(departmentRows.filter((department) => department.status === 'active'));
                    setCategories(result.categories);
                    setConfigured(result.configured);
                    setApprovalMode(result.approval_mode || 'AND');
                    setContext({ business_unit: result.business_unit || '', requester: result.requester || '' });
                }
            })
            .catch((failure) => {
                if (!cancelled) setError(failure.message);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [selectedBranchId, kind, isScoped, defaultScopedTarget]);
    const departmentOptions = isScoped ? scopedOrgOptions : departments.map((department) => department.name);
    const branchReady = loadedBranchId === selectedBranchId && !loading;
    const branchOptions =
        !selectedBranchId || branches.some((branch) => branch.id === selectedBranchId)
            ? branches
            : [...branches, { id: selectedBranchId, name: context.business_unit || selectedBranchId }];
    const category = categories.find(
        (item) => item.id === assetCategoryId({ category: form.category, type: form.type }, categories),
    );
    const quantity = kind === 'repair' || !category?.manageQuantity ? 1 : Number(form.quantity);
    const upload = async (file?: File, photo = false) => {
        if (!file || uploadPending.current || loading || saving || (form.attachments?.length || 0) >= 10) return;
        uploadPending.current = true;
        setUploading(true);
        setUploadProgress(0);
        setError('');
        try {
            const saved = await uploadFileToS3(file, 'assets/requests', (progress) => {
                if (mounted.current) setUploadProgress(progress);
            });
            if (mounted.current)
                setForm((previous) => ({
                    ...previous,
                    ...(photo ? { photo_url: saved.url } : {}),
                    attachments: [...(previous.attachments || []), { name: saved.name, url: saved.url }],
                }));
        } catch (failure) {
            if (mounted.current) setError(failure instanceof Error ? failure.message : 'Upload failed');
        } finally {
            uploadPending.current = false;
            if (mounted.current) setUploading(false);
        }
    };
    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (
            pending.current ||
            !branchReady ||
            uploading ||
            !configured ||
            options.loading ||
            options.error ||
            (kind === 'purchase' && !categories.length)
        )
            return;
        pending.current = true;
        setSaving(true);
        setError('');
        try {
            const total = Math.round(Number(form.price) * quantity * 100) / 100;
            await api.post('/it/assets/requests', {
                kind,
                branch_id: selectedBranchId,
                ...(kind === 'purchase'
                    ? {
                          category_id: category?.id,
                          asset_name: form.name.trim(),
                          specifications: form.description.trim(),
                          requested_for: requestedFor.trim() || null,
                          asset_details: purchaseAssetDetails(form),
                      }
                    : {
                          asset_id: selectedAsset,
                          repair_work: repairWork.trim() || null,
                          repair_accessories: repairAccessories.trim() || null,
                      }),
                quantity,
                reason: reason.trim(),
                estimated_cost: total,
                currency: form.price_currency,
                required_date: date || null,
                vendor_supplier: form.vendor_supplier.trim() || null,
                attachments: form.attachments || [],
            });
            if (mounted.current) {
                await onSaved();
                onClose();
            }
        } catch (failure) {
            if (mounted.current) setError(failure instanceof Error ? failure.message : 'Unable to submit request');
        } finally {
            pending.current = false;
            if (mounted.current) setSaving(false);
        }
    };
    const field = 'w-full rounded border border-input bg-white px-3 py-2 text-sm';
    const required = (label: string) => (
        <span>
            {$ui(label)}{' '}
            <span className="text-destructive" aria-hidden="true">
                *
            </span>
        </span>
    );
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !saving && !uploading) onClose();
            }}
        >
            <DialogContent
                data-asset-dialog=""
                className="asset-inventory-dialog"
                aria-describedby="asset-request-description"
            >
                <div className="asset-dialog-header">
                    <DialogTitle className="asset-dialog-title">
                        {$ui(kind === 'purchase' ? 'Request Purchase' : 'Request Repair')}
                    </DialogTitle>
                </div>
                <form className="asset-dialog-form" onSubmit={submit}>
                    <div className="asset-dialog-body">
                        <p id="asset-request-description" className="mb-3 text-sm text-muted-foreground">
                            {$ui('Submitting a request does not create or change inventory.')}
                        </p>
                        <p className="mb-3 text-sm">
                            {$ui('Approval rule')}: {approvalMode} ·{' '}
                            {$ui(
                                approvalMode === 'OR'
                                    ? 'Either BU or Finance may approve.'
                                    : 'Both must approve: BU first, then Finance.',
                            )}
                        </p>
                        {!loading && !error && !configured && (
                            <p role="alert" className="mb-3 text-sm text-destructive">
                                {$ui('Configure BU and Finance approvers for this business unit before submitting.')}
                            </p>
                        )}
                        {context.requester && (
                            <p className="mb-3 text-sm">
                                {$ui('Requested By')}: {context.requester}
                            </p>
                        )}
                        <fieldset disabled={loading || saving || uploading} className="asset-inventory-fieldset">
                            {kind === 'repair' && (
                                <label className="mb-4 block space-y-1 text-sm">
                                    {required('Asset to repair')}
                                    <AssetSelect
                                        aria-label={$ui('Asset to repair')}
                                        required
                                        value={selectedAsset}
                                        onChange={(event) => {
                                            setAsset(event.target.value);
                                            const asset = assets.find(
                                                (item) => item.id === event.target.value && item.branch_id === branchId,
                                            );
                                            setForm(
                                                asset
                                                    ? requestFormForAsset(asset, branchId)
                                                    : {
                                                          ...INITIAL_ASSET_FORM,
                                                          branch_id: branchId,
                                                          purchase_date: '',
                                                          price: '',
                                                      },
                                            );
                                        }}
                                        className={field}
                                    >
                                        <option value="">{$ui('Select asset')}</option>
                                        {assets
                                            .filter(
                                                (asset) =>
                                                    asset.branch_id === branchId &&
                                                    !['retired', 'maintenance'].includes(asset.status),
                                            )
                                            .map((asset) => (
                                                <option key={asset.id} value={asset.id}>
                                                    {asset.name} · {asset.asset_tag || asset.serial_number || asset.id}
                                                </option>
                                            ))}
                                    </AssetSelect>
                                </label>
                            )}
                            {kind === 'purchase' && !loading && !error && !categories.length && (
                                <p role="status" className="mb-3 text-sm text-muted-foreground">
                                    {$ui(
                                        'No categories are enabled for purchase requests. Open the Category tab, edit a category, enable Allow Request, then reopen this form.',
                                    )}
                                </p>
                            )}
                            <AssetModalFormFields
                                categories={categories}
                                assetForm={form}
                                setAssetForm={setForm}
                                branches={branchOptions}
                                branchLocked={kind === 'repair'}
                                mode={kind}
                                conditions={options.conditions}
                                purposes={options.purposes}
                                workSites={options.workSites}
                                existingCondition={repairAsset?.condition}
                                existingPurpose={repairAsset?.use_for || undefined}
                                existingSite={repairAsset?.site || undefined}
                                onRefreshSites={() => void options.refresh()}
                                refreshingSites={options.loading}
                            />
                            <AssetModalAdditionalFields
                                assetForm={form}
                                setAssetForm={setForm}
                                employees={[]}
                                editingAsset={repairAsset || null}
                                activeBranchId={selectedBranchId}
                                mode={kind}
                                uploadingPhoto={uploading}
                                handlePhotoSelect={(event) => void upload(event.target.files?.[0], true)}
                                handleRemovePhoto={() =>
                                    setForm((previous) => ({
                                        ...previous,
                                        photo_url: null,
                                        attachments: (previous.attachments || []).filter(
                                            (item) => item.url !== previous.photo_url,
                                        ),
                                    }))
                                }
                            />
                            <section className="mt-4 space-y-3 border-t border-border pt-4">
                                <h3 className="text-sm font-medium">{$ui('Request Details')}</h3>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {kind === 'purchase' && (
                                        <div className="min-w-0 space-y-1 text-sm">
                                            <label htmlFor="request-department">{$ui('Department')}</label>
                                            <SearchableSelect
                                                id="request-department"
                                                value={requestedFor}
                                                onChange={setRequestedFor}
                                                showClear={!isScoped || departmentOptions.length > 1}
                                                disabled={loading || saving || uploading}
                                                placeholder={$ui('Select department...')}
                                                searchPlaceholder={$ui('Search departments...')}
                                                buttonClassName="min-h-10 !text-sm"
                                                options={departmentOptions.map((name) => ({
                                                    value: name,
                                                    label: name,
                                                }))}
                                            />
                                            {!loading && !departmentOptions.length && (
                                                <span className="block text-xs text-muted-foreground">
                                                    {$ui('No departments found.')}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                    <label className="block space-y-1 text-sm">
                                        <span>
                                            {$ui(kind === 'repair' ? 'Required Completion Date' : 'Required Date')}
                                        </span>
                                        <input
                                            aria-label={$ui('Required Date')}
                                            type="date"
                                            value={date}
                                            onChange={(event) => setDate(event.target.value)}
                                            className={field}
                                        />
                                    </label>
                                </div>
                                <label className="block space-y-1 text-sm">
                                    {required(kind === 'repair' ? 'Problem / Repair Reason' : 'Purchase Reason')}
                                    <textarea
                                        aria-label={$ui('Request reason')}
                                        required
                                        maxLength={2000}
                                        rows={3}
                                        value={reason}
                                        onChange={(event) => setReason(event.target.value)}
                                        className={field}
                                    />
                                </label>
                                {kind === 'repair' && (
                                    <>
                                        <label className="block space-y-1 text-sm">
                                            <span>{$ui('Repair Work / Parts Needed')}</span>
                                            <textarea
                                                aria-label={$ui('Repair Work / Parts Needed')}
                                                maxLength={2000}
                                                rows={2}
                                                value={repairWork}
                                                onChange={(event) => setRepairWork(event.target.value)}
                                                className={field}
                                            />
                                        </label>
                                        <label className="block space-y-1 text-sm">
                                            <span>{$ui('Accessories Sent for Repair')}</span>
                                            <input
                                                aria-label={$ui('Accessories Sent for Repair')}
                                                maxLength={1000}
                                                value={repairAccessories}
                                                onChange={(event) => setRepairAccessories(event.target.value)}
                                                className={field}
                                            />
                                        </label>
                                    </>
                                )}

                                <p className="text-sm font-medium">
                                    {$ui('Estimated Total Cost')}: {form.price_currency}{' '}
                                    {(Math.round(Number(form.price || 0) * quantity * 100) / 100).toFixed(2)}
                                </p>
                                <RequestAttachments
                                    attachments={form.attachments || []}
                                    disabled={loading || saving || uploading}
                                    uploading={uploading}
                                    progress={uploadProgress}
                                    onUpload={(file) => upload(file)}
                                    onRemove={(index) =>
                                        setForm((previous) => ({
                                            ...previous,
                                            ...(previous.photo_url === previous.attachments?.[index]?.url
                                                ? { photo_url: null }
                                                : {}),
                                            attachments: previous.attachments?.filter((_, i) => i !== index),
                                        }))
                                    }
                                />
                            </section>
                        </fieldset>
                        {(error || options.error) && (
                            <p role="alert" className="mt-3 text-sm text-destructive">
                                {error || options.error}
                            </p>
                        )}
                    </div>
                    <div className="asset-dialog-footer">
                        <button
                            type="submit"
                            disabled={
                                !branchReady ||
                                saving ||
                                uploading ||
                                !configured ||
                                options.loading ||
                                !!options.error ||
                                (kind === 'purchase' && !categories.length)
                            }
                            className="rounded bg-primary px-4 py-2 text-white disabled:opacity-50"
                        >
                            {$ui(saving ? 'Submitting...' : 'Submit Request')}
                        </button>
                        <button
                            type="button"
                            disabled={saving || uploading}
                            onClick={onClose}
                            className="rounded border border-input px-4 py-2"
                        >
                            {$ui('Cancel')}
                        </button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
