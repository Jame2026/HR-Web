import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import { AssetActionLabel } from "../shared/AssetActionLabel";
import { AssetRequestAction } from '../../assetRequestEnums';
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/shared/lib/apiClient';
import { useUiText } from '@/hooks/useUiText';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import { categoryPolicy } from '../../categoryPolicy';
import { STANDARD_ASSET_CATEGORIES, type AssetCategoryCardConfig } from '../../constants';
import { useAssetFormOptions } from '../../hooks/useAssetFormOptions';
import { actionLabel, statusLabel, type AssetWorkflowRequest } from './workflowTypes';
export function AssetRequestDecision({
    row,
    action,
    onClose,
    onSaved,
}: {
    row: AssetWorkflowRequest;
    action: AssetRequestAction;
    onClose: () => void;
    onSaved: () => Promise<void>;
}) {
    const $ui = useUiText();
    const [remark, setRemark] = useState(''),
        [error, setError] = useState(''),
        [saving, setSaving] = useState(false);
    const [name, setName] = useState(row.asset_details?.name || row.asset_name || row.category_name),
        [serials, setSerials] = useState(row.quantity === 1 ? row.asset_details?.serial_number || '' : '');
    const [price, setPrice] = useState(String(Math.floor(((row.estimated_cost || 0) / row.quantity) * 100) / 100));
    const [actualCost, setActualCost] = useState(''),
        [condition, setCondition] = useState(row.asset_details?.condition || ''),
        [site, setSite] = useState(row.asset_details?.site || '');
    const [years, setYears] = useState(
            row.asset_details?.warranty_years == null ? '' : String(row.asset_details.warranty_years),
        ),
        [from, setFrom] = useState(row.asset_details?.warranty_from || ''),
        [to, setTo] = useState(row.asset_details?.warranty_to || '');
    const [vendor, setVendor] = useState(row.vendor_supplier || ''),
        [purchaseDate, setPurchaseDate] = useState(row.asset_details?.purchase_date || '');
    const [useFor, setUseFor] = useState(row.asset_details?.use_for || '');
    const [categories, setCategories] = useState<AssetCategoryCardConfig[] | null>(null);
    const receive = action === AssetRequestAction.Receive,
        completeRepair = action === AssetRequestAction.CompleteRepair;
    const options = useAssetFormOptions(receive || completeRepair, row.branch_id);
    const pending = useRef(false),
        mounted = useRef(true);
    const keepRequest = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);
    useEffect(() => {
        if (!receive) return;
        let cancelled = false;
        api.get<{ categories: AssetCategoryCardConfig[] | null }>(
            `/it/assets/categories?branchId=${encodeURIComponent(row.branch_id)}`,
        )
            .then((config) => {
                if (!cancelled) setCategories(config.categories ?? STANDARD_ASSET_CATEGORIES);
            })
            .catch((failure) => {
                if (!cancelled) setError(failure.message);
            });
        return () => {
            cancelled = true;
        };
    }, [receive, row.branch_id]);
    const currentCategory = categories?.find((category) => category.id === row.category_id);
    const policy = categoryPolicy(categories || [], currentCategory?.name || row.category_name);
    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (pending.current) return;
        if (
            receive &&
            policy.serial &&
            serials
                .split('\n')
                .map((value) => value.trim())
                .filter(Boolean).length !== row.quantity
        ) {
            setError($ui('Enter one unique serial number per unit, one per line.'));
            return;
        }
        if (receive && Number(price) * row.quantity > (row.estimated_cost || 0) + 0.001) {
            setError($ui('Total received cost exceeds the approved budget.'));
            return;
        }
        pending.current = true;
        setSaving(true);
        setError('');
        try {
            await api.post(`/it/assets/requests/${encodeURIComponent(row.id)}/decisions`, {
                expected_revision: row.revision,
                action,
                remark: remark.trim(),
                ...(completeRepair ? { actual_cost: Number(actualCost), condition } : {}),
                ...(receive
                    ? {
                          assets: Array.from({ length: row.quantity }, (_, index) => ({
                              name: name.trim(),
                              type: currentCategory?.subType || row.asset_details?.type || 'Equipment',
                              use_for: useFor || null,
                              lifecycle_years: row.asset_details?.lifecycle_years ?? null,
                              photo_url: row.asset_details?.photo_url || null,
                              ...(policy.tagging && row.quantity === 1
                                  ? { asset_tag: row.asset_details?.asset_tag || null }
                                  : {}),
                              price: Number(price),
                              price_currency: row.currency,
                              condition,
                              site,
                              vendor_supplier: vendor.trim() || null,
                              purchase_date: purchaseDate || null,
                              description: row.specifications || remark.trim(),
                              ...(policy.serial
                                  ? {
                                        serial_number: serials
                                            .split('\n')
                                            .map((value) => value.trim())
                                            .filter(Boolean)[index],
                                    }
                                  : {}),
                              ...(policy.warranty
                                  ? { warranty_years: Number(years), warranty_from: from, warranty_to: to }
                                  : {}),
                          })),
                      }
                    : {}),
            });
            if (mounted.current) {
                await onSaved();
                onClose();
            }
        } catch (failure) {
            if (mounted.current) setError(failure instanceof Error ? failure.message : 'Unable to save request action');
        } finally {
            pending.current = false;
            if (mounted.current) setSaving(false);
        }
    };
    const field = 'w-full rounded-lg border border-input bg-white px-3 py-2 text-sm';
    const loading = (receive && !categories) || ((receive || completeRepair) && options.loading);
    const nextStatus = row.transitions?.[action];
    const statusPreview = nextStatus && (
        <div
            aria-label={$ui('Status update')}
            className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm"
        >
            <span>{$ui(statusLabel(row.status))}</span>
            <i className="ri-arrow-right-line text-muted-foreground" aria-hidden="true" />
            <span className="font-medium text-primary">{$ui(statusLabel(nextStatus))}</span>
        </div>
    );
    if (action === AssetRequestAction.Cancel)
        return (
            <Dialog
                open
                onOpenChange={(open) => {
                    if (!open && !saving) onClose();
                }}
            >
                <DialogContent
                    data-asset-dialog=""
                    aria-describedby="asset-cancel-description"
                    onOpenAutoFocus={(event) => {
                        event.preventDefault();
                        keepRequest.current?.focus();
                    }}
                >
                    <div className="asset-dialog-header">
                        <DialogTitle>{$ui('Cancel this request?')}</DialogTitle>
                    </div>
                    <form onSubmit={submit} className="asset-dialog-form">
                        <div className="asset-dialog-body space-y-4">
                            <p id="asset-cancel-description" className="text-sm text-muted-foreground">
                                {$ui('Please confirm that you want to cancel this asset request.')}
                            </p>
                            {statusPreview}
                            <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
                                <p className="font-medium">{row.asset_name || row.category_name}</p>
                                <p className="mt-1 text-muted-foreground">
                                    {row.category_name} · {row.quantity} {$ui('unit(s)')}
                                </p>
                            </div>
                            <label className="block space-y-1 text-sm">
                                <span>
                                    {$ui('Cancellation reason')}{' '}
                                    <span className="text-destructive" aria-hidden="true">
                                        *
                                    </span>
                                </span>
                                <textarea
                                    aria-label={$ui('Cancellation reason')}
                                    required
                                    disabled={saving}
                                    maxLength={2000}
                                    rows={3}
                                    value={remark}
                                    onChange={(event) => setRemark(event.target.value)}
                                    className={field}
                                />
                            </label>
                            {error && (
                                <p role="alert" className="text-sm text-destructive">
                                    {error}
                                </p>
                            )}
                        </div>
                        <div className="asset-dialog-footer">
                            <button
                                ref={keepRequest}
                                type="button"
                                disabled={saving}
                                onClick={onClose}
                                className="rounded-lg border border-input px-4 py-2"
                            >
                                {$ui('Keep Request')}
                            </button>
                            <button
                                type="submit"
                                disabled={saving || !remark.trim()}
                                className="!bg-destructive px-4 py-2 !text-destructive-foreground disabled:opacity-50"
                            >
                                <AssetActionLabel loading={saving}>{$ui('Yes, Cancel Request')}</AssetActionLabel>
                            </button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        );
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !saving) onClose();
            }}
        >
            <DialogContent data-asset-dialog="" aria-describedby="asset-decision-description">
                <div className="asset-dialog-header">
                    <DialogTitle>{$ui(actionLabel(action))}</DialogTitle>
                </div>
                <form onSubmit={submit} className="asset-dialog-form">
                    <div className="asset-dialog-body space-y-4">
                        <p id="asset-decision-description" className="text-sm">
                            {row.category_name} · {row.quantity} {$ui('unit(s)')} · {$ui('Approved budget')}:{' '}
                            {row.currency} {row.estimated_cost}
                        </p>
                        {statusPreview}
                        {action === AssetRequestAction.Reject && nextStatus === row.status && (
                            <p className="text-sm text-muted-foreground">
                                {$ui(
                                    'Either may approve. One rejection keeps the request pending for the other approver; both rejections reject the request.',
                                )}
                            </p>
                        )}
                        <fieldset disabled={saving || !!loading} className="space-y-3">
                            {receive && (
                                <>
                                    <p className="text-sm text-muted-foreground">
                                        {$ui(
                                            'Receiving creates one unassigned inventory record per unit. Tags follow the category tagging settings.',
                                        )}
                                    </p>
                                    <label className="block text-sm">
                                        {$ui('Asset Model')}
                                        <input
                                            required
                                            maxLength={255}
                                            value={name}
                                            onChange={(event) => setName(event.target.value)}
                                            className={field}
                                        />
                                    </label>
                                    <label className="block text-sm">
                                        {$ui('Use For')}
                                        <AssetSelect
                                            aria-label={$ui('Received use for')}
                                            value={useFor}
                                            onChange={(event) => setUseFor(event.target.value)}
                                            className={field}
                                        >
                                            <option value="">{$ui('Select purpose')}</option>
                                            {options.purposes.map((item) => (
                                                <option key={item.id} value={item.name}>
                                                    {item.name}
                                                </option>
                                            ))}
                                        </AssetSelect>
                                    </label>
                                    <label className="block text-sm">
                                        {$ui('Unit Cost')}
                                        <input
                                            aria-label={$ui('Received unit cost')}
                                            required
                                            type="number"
                                            min={0}
                                            step="0.01"
                                            value={price}
                                            onChange={(event) => setPrice(event.target.value)}
                                            className={field}
                                        />
                                    </label>
                                    <label className="block text-sm">
                                        {$ui('Vendor / Supplier')}
                                        <input
                                            aria-label={$ui('Received supplier')}
                                            maxLength={255}
                                            value={vendor}
                                            onChange={(event) => setVendor(event.target.value)}
                                            className={field}
                                        />
                                    </label>
                                    <label className="block text-sm">
                                        {$ui('Purchase Date')}
                                        <DatePickerDMY prefillTodayOnFocus={false}
                                            aria-label={$ui('Received purchase date')}
                                            value={purchaseDate}
                                            onChange={(dateValue) => setPurchaseDate(dateValue)}
                                            className={`${field} pr-9`}
                                        />
                                    </label>
                                    <label className="block text-sm">
                                        {$ui('Physical Location / Branch')}
                                        <AssetSelect
                                            aria-label={$ui('Received location')}
                                            required
                                            value={site}
                                            onChange={(event) => setSite(event.target.value)}
                                            className={field}
                                        >
                                            <option value="">{$ui('Select location')}</option>
                                            {options.workSites.map((item) => (
                                                <option key={item.id} value={item.name}>
                                                    {item.name}
                                                </option>
                                            ))}
                                        </AssetSelect>
                                    </label>
                                    {policy.serial && (
                                        <label className="block text-sm">
                                            {$ui('Serial Numbers — one per unit')}
                                            <textarea
                                                aria-label={$ui('Received serial numbers')}
                                                required
                                                value={serials}
                                                onChange={(event) => setSerials(event.target.value)}
                                                rows={3}
                                                className={field}
                                            />
                                        </label>
                                    )}
                                    {policy.warranty && (
                                        <div className="grid gap-3 sm:grid-cols-3">
                                            <label className="block text-sm">
                                                {$ui('Warranty Year')}
                                                <input
                                                    aria-label={$ui('Received warranty years')}
                                                    required
                                                    type="number"
                                                    min={0}
                                                    max={100}
                                                    step={1}
                                                    value={years}
                                                    onChange={(event) => setYears(event.target.value)}
                                                    className={field}
                                                />
                                            </label>
                                            <label className="block text-sm">
                                                {$ui('Warranty From')}
                                                <DatePickerDMY prefillTodayOnFocus={false}
                                                    aria-label={$ui('Received warranty from')}
                                                    required
                                                    value={from}
                                                    max={to || undefined}
                                                    onChange={(dateValue) => setFrom(dateValue)}
                                                    className={`${field} pr-9`}
                                                />
                                            </label>
                                            <label className="block text-sm">
                                                {$ui('Warranty To')}
                                                <DatePickerDMY prefillTodayOnFocus={false}
                                                    aria-label={$ui('Received warranty to')}
                                                    required
                                                    value={to}
                                                    min={from || undefined}
                                                    onChange={(dateValue) => setTo(dateValue)}
                                                    className={`${field} pr-9`}
                                                />
                                            </label>
                                        </div>
                                    )}
                                </>
                            )}
                            {(receive || completeRepair) && (
                                <label className="block text-sm">
                                    {$ui('Condition')}
                                    <AssetSelect
                                        aria-label={$ui('Resulting condition')}
                                        required
                                        value={condition}
                                        onChange={(event) => setCondition(event.target.value)}
                                        className={field}
                                    >
                                        <option value="">{$ui('Select condition')}</option>
                                        {options.conditions.map((item) => (
                                            <option key={item.id} value={item.name}>
                                                {item.name}
                                            </option>
                                        ))}
                                    </AssetSelect>
                                </label>
                            )}
                            {completeRepair && (
                                <label className="block text-sm">
                                    {$ui('Actual Repair Cost')}
                                    <input
                                        aria-label={$ui('Actual Repair Cost')}
                                        required
                                        type="number"
                                        min={0}
                                        max={row.estimated_cost}
                                        step="0.01"
                                        value={actualCost}
                                        onChange={(event) => setActualCost(event.target.value)}
                                        className={field}
                                    />
                                </label>
                            )}
                            <label className="block text-sm">
                                {$ui('Remark / Reason')}
                                <textarea
                                    aria-label={$ui('Decision remark')}
                                    required
                                    maxLength={2000}
                                    rows={3}
                                    value={remark}
                                    onChange={(event) => setRemark(event.target.value)}
                                    className={field}
                                />
                            </label>
                        </fieldset>
                        {(error || options.error) && (
                            <p role="alert" className="text-sm text-destructive">
                                {error || options.error}
                            </p>
                        )}
                    </div>
                    <div className="asset-dialog-footer">
                        <button
                            type="button"
                            disabled={saving}
                            onClick={onClose}
                            className="rounded-lg border border-input px-4 py-2"
                        >
                            {$ui('Cancel')}
                        </button>
                        <button
                            type="submit"
                            disabled={saving || !!loading || !!options.error}
                            className="rounded-lg bg-primary px-4 py-2 text-white disabled:opacity-50"
                        >
                            <AssetActionLabel loading={saving}>{$ui(actionLabel(action))}</AssetActionLabel>
                        </button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
