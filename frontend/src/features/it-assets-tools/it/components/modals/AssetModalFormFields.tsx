import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { updateWarrantyDates } from '../../warrantyDates';
import { categoryPolicy } from '../../categoryPolicy';
import { assetCategoryId } from '../categories/tab/assetCategoryMembership';
import { useUiText } from '@/hooks/useUiText';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { AssetConditionItem, AssetFormState, Branch } from '../../types';
import type { AssetCategoryCardConfig } from '../../constants';

interface Props {
    categories: AssetCategoryCardConfig[];
    assetForm: AssetFormState;
    setAssetForm: Dispatch<SetStateAction<AssetFormState>>;
    branches: Branch[];
    conditions: AssetConditionItem[];
    existingCondition?: string;
    existingPurpose?: string;
    purposes?: AssetConditionItem[];
    brands?: AssetConditionItem[];
    existingSite?: string;
    workSites?: Array<{ id: string; name: string; branch_id: string | null }>;
    activeBranchName?: string | null;
    onRefreshSites?: () => void;
    refreshingSites: boolean;
    branchLocked?: boolean;
    editing?: boolean;
    tagPreview?: { auto: boolean; tag: string; loading: boolean; error: boolean; refresh: () => void };
    mode?: 'inventory' | 'purchase' | 'repair';
}

export function AssetModalFormFields({
    categories,
    assetForm: form,
    setAssetForm,
    branches,
    conditions,
    existingCondition,
    existingPurpose,
    purposes = [],
    brands = [],
    existingSite,
    workSites = [],
    onRefreshSites,
    refreshingSites,
    branchLocked,
    editing,
    tagPreview,
    mode = 'inventory',
}: Props) {
    const $ui = useUiText();
    const repair = mode === 'repair';
    const inventory = mode === 'inventory';
    const policy = categoryPolicy(categories, form.category, form.type);
    const set = (field: keyof AssetFormState, value: string) =>
        setAssetForm((previous) =>
            field === 'warranty_months' || field === 'warranty_from' || field === 'warranty_to'
                ? updateWarrantyDates(previous, field, value)
                : { ...previous, [field]: value },
        );
    const field = (id: string, label: string, control: ReactNode, wide = false, required = false) => (
        <div className={`asset-inventory-field${wide ? ' asset-inventory-wide' : ''}`}>
            <label htmlFor={id}>
                {$ui(label)}
                {required && (
                    <span className="text-destructive" aria-hidden="true">
                        {' '}
                        *
                    </span>
                )}
            </label>
            {control}
        </div>
    );
    const text = (id: string, label: string, key: keyof AssetFormState, maxLength = 255, required = false, wide = false) =>
        field(
            id,
            label,
            <input
                disabled={repair && key !== 'vendor_supplier'}
                id={id}
                value={String(form[key] ?? '')}
                onChange={(event) => set(key, event.target.value)}
                maxLength={maxLength}
                required={required}
            />,
            wide,
            required,
        );
    const years = (id: string, label: string, key: 'lifecycle_years', max: number) =>
        field(
            id,
            label,
            <div className="asset-inventory-unit">
                <input
                    disabled={repair}
                    id={id}
                    type="number"
                    min="0"
                    max={max}
                    step="1"
                    value={form[key]}
                    onChange={(event) => set(key, event.target.value)}
                />
                <span>{$ui('years')}</span>
            </div>,
        );
    const sites = workSites.filter((site) => site.branch_id === form.branch_id);
    const selectedCategory = form.category
        ? categories.find((category) => category.id === assetCategoryId({ category: form.category }, categories))
        : undefined;
    const categoryType = repair ? form.type : (selectedCategory?.subType ?? (editing ? form.type : ''));
    return (
        <div className="asset-inventory-sections">
            <section aria-labelledby="asset-identification-heading">
                <h3 id="asset-identification-heading">{$ui('Asset Identification')}</h3>
                <div className="asset-inventory-grid">
                    {field(
                        'asset-branch',
                        'Business Unit (BU)',
                        <AssetSelect
                            id="asset-branch"
                            required
                            disabled={branchLocked}
                            value={form.branch_id}
                            onChange={(event) =>
                                setAssetForm((previous) => ({
                                    ...previous,
                                    branch_id: event.target.value,
                                    category: '',
                                    type: '',
                                    use_for: '',
                                    brand: '',
                                    quantity: 1,
                                    site: '',
                                    condition: '',
                                    employee_id: '',
                                    status: previous.employee_id ? 'inventory' : previous.status,
                                }))
                            }
                        >
                            <option value="">{$ui('Select business unit')}</option>
                            {branches.map((branch) => (
                                <option key={branch.id} value={branch.id}>
                                    {branch.name}
                                </option>
                            ))}
                        </AssetSelect>,
                        true,
                        true,
                    )}
                    {field(
                        'asset-use-for',
                        'Use For',
                        <AssetSelect
                            id="asset-use-for"
                            disabled={repair || refreshingSites}
                            value={form.use_for}
                            onChange={(event) => set('use_for', event.target.value)}
                        >
                            <option value="">{$ui('Select purpose')}</option>
                            {existingPurpose && !purposes.some((purpose) => purpose.name === existingPurpose) && (
                                <option value={existingPurpose}>{existingPurpose}</option>
                            )}
                            {purposes.map((purpose) => (
                                <option key={purpose.id} value={purpose.name}>
                                    {purpose.name}
                                </option>
                            ))}
                        </AssetSelect>,
                        inventory && !policy.serial,
                    )}
                    {policy.serial &&
                        text(
                            'asset-serial-number',
                            'Serial Number',
                            'serial_number',
                            255,
                            inventory && policy.configured,
                        )}
                    {field(
                        'asset-category',
                        'Category',
                        <AssetSelect
                            id="asset-category"
                            disabled={repair}
                            required
                            value={form.category}
                            onChange={(event) =>
                                setAssetForm((previous) => ({
                                    ...previous,
                                    category: event.target.value,
                                    type:
                                        categories.find((category) => category.name === event.target.value)?.subType ||
                                        '',
                                    quantity: 1,
                                }))
                            }
                        >
                            <option value="">{$ui('Select category')}</option>
                            {[
                                ...new Set(
                                    [
                                        ...categories
                                            .filter((category) => category.status !== 'Inactive')
                                            .map((category) => category.name),
                                        form.category,
                                    ].filter(Boolean),
                                ),
                            ].map((category) => (
                                <option key={category} value={category}>
                                    {category}
                                </option>
                            ))}
                        </AssetSelect>,
                        true,
                        true,
                    )}
                    {field('asset-type', 'Type', <input id="asset-type" readOnly value={categoryType} />, true)}
                    {inventory && field(
                        'asset-brand',
                        'Brand',
                        <AssetSelect
                            id="asset-brand"
                            disabled={refreshingSites || !form.branch_id}
                            value={form.brand}
                            onChange={(event) => set('brand', event.target.value)}
                        >
                            <option value="">{$ui('Select brand')}</option>
                            {form.brand && !brands.some((brand) => brand.name === form.brand) && (
                                <option value={form.brand}>{form.brand}</option>
                            )}
                            {brands.map((brand) => (
                                <option key={brand.id} value={brand.name}>{brand.name}</option>
                            ))}
                        </AssetSelect>,
                        true,
                    )}
                    {inventory && text('asset-model', 'Model', 'branch_model', 255, false, true)}
                    {(!editing || !inventory) &&
                        policy.quantity &&
                        field(
                            'asset-quantity',
                            'Quantity',
                            <div>
                                <input
                                    id="asset-quantity"
                                    type="number"
                                    min="1"
                                    max={inventory && policy.serial ? 1 : 100}
                                    disabled={repair}
                                    step="1"
                                    required
                                    value={form.quantity}
                                    onChange={(event) => set('quantity', event.target.value)}
                                />
                                <p className="asset-inventory-hint">
                                    {$ui(
                                        inventory && policy.serial
                                            ? 'Enter serial-tracked assets one unit at a time.'
                                            : 'Each unit gets its own inventory and assignment history. Cost is per unit.',
                                    )}
                                </p>
                            </div>,
                            false,
                            true,
                        )}
                </div>
            </section>
            <section aria-labelledby="asset-financial-heading">
                <h3 id="asset-financial-heading">{$ui('Financial & Lifecycle')}</h3>
                <div className="asset-inventory-grid asset-inventory-thirds">
                    {years('asset-lifecycle-years', 'Lifecycle Period', 'lifecycle_years', 200)}
                    {text('asset-vendor-supplier', 'Vendor / Supplier', 'vendor_supplier')}
                    {field(
                        'asset-price',
                        repair ? 'Estimated Repair Cost' : mode === 'purchase' ? 'Estimated Unit Cost' : 'Asset Cost',
                        <div className="asset-inventory-unit">
                            <AssetSelect
                                aria-label={$ui('Asset cost currency')}
                                value={form.price_currency}
                                onChange={(event) => set('price_currency', event.target.value)}
                            >
                                {[...new Set(['USD', 'KHR', form.price_currency].filter(Boolean))].map((currency) => (
                                    <option key={currency} value={currency}>
                                        {currency}
                                    </option>
                                ))}
                            </AssetSelect>
                            <input
                                id="asset-price"
                                type="number"
                                min="0"
                                max="9999999999.99"
                                step="0.01"
                                required={!inventory}
                                value={form.price}
                                onChange={(event) => set('price', event.target.value)}
                            />
                        </div>,
                        false,
                        !inventory,
                    )}
                </div>
            </section>
            {policy.warranty && (
                <section aria-labelledby="asset-timing-heading">
                    <h3 id="asset-timing-heading">{$ui('Asset Timing')}</h3>
                    <div className="asset-inventory-grid asset-inventory-thirds">
                        {field(
                            'asset-warranty-months',
                            'Warranty Period',
                            <div className="asset-inventory-unit">
                                <input
                                    id="asset-warranty-months"
                                    disabled={repair}
                                    type="number"
                                    min="0"
                                    max="1200"
                                    step="1"
                                    required={inventory && policy.configured}
                                    value={form.warranty_months}
                                    onChange={(event) => set('warranty_months', event.target.value)}
                                />
                                <span>{$ui('months')}</span>
                            </div>,
                            false,
                            inventory && policy.configured,
                        )}
                        {field(
                            'asset-warranty-from',
                            'Warranty From',
                            <DatePickerDMY
                                id="asset-warranty-from"
                                disabled={repair}
                                required={(inventory && policy.configured) || form.warranty_months !== ''}
                                value={form.warranty_from}
                                onChange={(value) => set('warranty_from', value)}
                            />,
                            false,
                            (inventory && policy.configured) || form.warranty_months !== '',
                        )}
                        {field(
                            'asset-warranty-to',
                            'Warranty To',
                            <DatePickerDMY
                                id="asset-warranty-to"
                                disabled={repair}
                                required={(inventory && policy.configured) || form.warranty_months !== ''}
                                value={form.warranty_to}
                                min={form.warranty_from || undefined}
                                onChange={(value) => set('warranty_to', value)}
                            />,
                            false,
                            (inventory && policy.configured) || form.warranty_months !== '',
                        )}
                    </div>
                    <p className="asset-inventory-hint">
                        {$ui('12 months = 1 year. The dates define the exact warranty period.')}
                    </p>
                </section>
            )}
            <section aria-labelledby="asset-responsibility-heading">
                <h3 id="asset-responsibility-heading">{$ui('Responsibility & Location')}</h3>
                <div className="asset-inventory-grid asset-inventory-thirds">
                    {text('asset-name', 'Asset Name', 'name', 255, true)}
                    {policy.tagging &&
                        field(
                            'asset-tag',
                            'Asset Tag ID',
                            <div>
                                <input
                                    id="asset-tag"
                                    disabled={repair || Number(form.quantity) > 1}
                                    value={
                                        Number(form.quantity) > 1
                                            ? ''
                                            : form.asset_tag || (tagPreview?.auto ? tagPreview.tag : '')
                                    }
                                    maxLength={100}
                                    placeholder={$ui(
                                        tagPreview?.loading ? 'Loading...' : 'Enter existing tag or leave blank',
                                    )}
                                    onChange={(event) => set('asset_tag', event.target.value)}
                                />
                                {tagPreview?.auto && tagPreview.tag && !form.asset_tag && (
                                    <p className="asset-inventory-hint">
                                        {$ui('Assigned on save.')}
                                    </p>
                                )}
                                {tagPreview?.error && (
                                    <button
                                        type="button"
                                        onClick={tagPreview.refresh}
                                        className="mt-1 text-xs text-primary underline"
                                    >
                                        {$ui('Retry')}
                                    </button>
                                )}
                            </div>,
                        )}
                    {field(
                        'asset-site',
                        'Physical Location / Branch',
                        <div className="asset-inventory-location">
                            <AssetSelect
                                id="asset-site"
                                required={inventory}
                                disabled={repair || refreshingSites}
                                value={form.site}
                                onChange={(event) => set('site', event.target.value)}
                            >
                                <option value="">{$ui('Select location')}</option>
                                {existingSite && !sites.some((site) => site.name === existingSite) && (
                                    <option value={existingSite}>{existingSite}</option>
                                )}
                                {sites.map((site) => (
                                    <option key={site.id} value={site.name}>
                                        {site.name}
                                    </option>
                                ))}
                            </AssetSelect>
                            <button
                                type="button"
                                aria-label={$ui('Refresh Sites')}
                                onClick={onRefreshSites}
                                disabled={repair || refreshingSites}
                            >
                                <i
                                    className={`ri-refresh-line ${refreshingSites ? 'animate-spin' : ''}`}
                                    aria-hidden="true"
                                />
                            </button>
                        </div>,
                        false,
                        inventory,
                    )}
                </div>
                {!refreshingSites && !sites.length && (
                    <p className="asset-inventory-hint">{$ui('No sites configured for this business unit.')}</p>
                )}
            </section>
            <section aria-labelledby="asset-condition-heading">
                <h3 id="asset-condition-heading">{$ui(inventory ? 'Condition & Accessory' : 'Condition & Remark')}</h3>
                <div className="asset-inventory-grid asset-inventory-halves">
                    {field(
                        'asset-condition',
                        'Condition',
                        <AssetSelect
                            id="asset-condition"
                            required={inventory}
                            disabled={repair || refreshingSites}
                            value={form.condition}
                            onChange={(event) => set('condition', event.target.value)}
                        >
                            <option value="">{$ui('Select condition')}</option>
                            {existingCondition &&
                                !conditions.some((condition) => condition.name === existingCondition) && (
                                    <option value={existingCondition}>{existingCondition}</option>
                                )}
                            {conditions.map((condition) => (
                                <option key={condition.id} value={condition.name}>
                                    {condition.name}
                                </option>
                            ))}
                        </AssetSelect>,
                        false,
                        inventory,
                    )}
                    {field(
                        'asset-status',
                        'Status',
                        <AssetSelect
                            id="asset-status"
                            value={form.status}
                            disabled={!inventory || !!form.employee_id}
                            onChange={(event) => set('status', event.target.value)}
                        >
                            {!!form.employee_id && <option value="active">{$ui('Assigned')}</option>}
                            <option value="inventory">{$ui('In Stock / Ready')}</option>
                            <option value="maintenance">{$ui('Under Repair')}</option>
                            <option value="retired">{$ui('Retired / Decommissioned')}</option>
                        </AssetSelect>,
                    )}
                </div>
                <div className="mt-3.5">
                    {field(
                        'asset-description',
                        inventory ? 'Accessory' : 'Remark',
                        <textarea
                            id="asset-description"
                            disabled={repair}
                            required={mode === 'purchase'}
                            maxLength={2000}
                            rows={3}
                            value={form.description}
                            placeholder={$ui('Laptop + Charger + Mouse + Pad + Bag')}
                            onChange={(event) => set('description', event.target.value)}
                        />,
                        false,
                        mode === 'purchase',
                    )}
                </div>
                {inventory && (
                    <div className="mt-3.5">
                        {field(
                            'asset-specs',
                            'Specs',
                            <textarea
                                id="asset-specs"
                                maxLength={2000}
                                rows={3}
                                value={form.specs}
                                onChange={(event) => set('specs', event.target.value)}
                            />,
                        )}
                    </div>
                )}
                {!refreshingSites && !conditions.length && (
                    <p className="asset-inventory-hint">
                        {$ui('No active conditions. Add a condition in Asset Inventory settings.')}
                    </p>
                )}
            </section>
        </div>
    );
}
