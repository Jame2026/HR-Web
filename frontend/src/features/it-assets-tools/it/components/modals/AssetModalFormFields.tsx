import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { updateWarrantyDates } from '../../warrantyDates';
import { categoryPolicy } from '../../categoryPolicy';
import { assetCategoryId } from '../categories/tab/assetCategoryMembership';
import { useUiText } from '@/hooks/useUiText';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { AssetConditionItem, AssetFormState, Branch, AssetStatusDefinition, Employee } from '../../types';
import { canReceiveAssets, personName } from '../assignments/assignmentRecords';
import type { AssetCategoryCardConfig } from '../../constants';

interface Props {
    categories: AssetCategoryCardConfig[];
    assetForm: AssetFormState;
    setAssetForm: Dispatch<SetStateAction<AssetFormState>>;
    branches: Branch[];
    conditions: AssetConditionItem[];
    statuses?: AssetStatusDefinition[];
    employees?: Employee[];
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

const TEXT_PLACEHOLDERS: Partial<Record<keyof AssetFormState, string>> = {
    branch_model: 'e.g. Dell Latitude 5440',
    name: 'e.g. Dell Latitude 5440',
    phone_number: 'e.g. 012 345 678',
    serial_number: 'e.g. DL-5440-893201',
    vendor_supplier: 'e.g. PTC Computer',
};

export function AssetModalFormFields({
    categories,
    assetForm: form,
    setAssetForm,
    branches,
    conditions,
    statuses = [],
    employees = [],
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
    // Warranty starts required before category selection; afterward the selected category controls it.
    const warrantyRequired = inventory && (!form.category.trim() || (policy.configured && policy.warranty));
    const set = (field: keyof AssetFormState, value: string) =>
        setAssetForm((previous) =>
            field === 'warranty_months' || field === 'warranty_from' || field === 'warranty_to'
                ? updateWarrantyDates(previous, field, value)
                : { ...previous, [field]: value },
        );
    const field = (id: string, label: string, control: ReactNode, span: boolean | 'full' = false, required = false) => (
        <div className={`asset-inventory-field${span === 'full' ? ' asset-inventory-full' : span ? ' asset-inventory-wide' : ''}`}>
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
    const text = (id: string, label: string, key: keyof AssetFormState, maxLength = 255, required = false, span: boolean | 'full' = false) =>
        field(
            id,
            label,
            <input
                disabled={repair && key !== 'vendor_supplier'}
                id={id}
                value={String(form[key] ?? '')}
                placeholder={$ui(TEXT_PLACEHOLDERS[key] || 'Enter value')}
                onChange={(event) => set(key, event.target.value)}
                maxLength={maxLength}
                required={required}
            />,
            span,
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
                    placeholder={$ui('e.g. 4')}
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
                <div className="asset-inventory-grid asset-inventory-thirds">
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
                        false,
                        true,
                    )}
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
                    )}
                    {inventory && text('asset-model', 'Asset Model', 'branch_model', 255, true)}
                    {inventory && text('asset-phone', 'Phone Number', 'phone_number', 40)}
                    {policy.serial &&
                        text(
                            'asset-serial-number',
                            'Serial Number',
                            'serial_number',
                            255,
                            inventory && policy.configured,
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
                        false,
                        true,
                    )}
                    {field('asset-type', 'Type', <input id="asset-type" readOnly value={categoryType} placeholder={$ui('Auto-filled from category')} />)}
                    {!inventory && text('asset-name', 'Asset Model', 'name', 255, true)}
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
                    {inventory && field(
                        'asset-condition-notes',
                        'Condition Notes',
                        <textarea id="asset-condition-notes" value={form.condition_notes || ''}
                            onChange={(event) => set('condition_notes', event.target.value)} maxLength={2000}
                            placeholder={$ui('Describe scratches, damage, or other condition details.')}
                            rows={3} />,
                        true,
                    )}
                    {field(
                        'asset-status',
                        'Status',
                        <AssetSelect
                            id="asset-status"
                            value={form.asset_status_id || statuses.find(item => item.is_system && item.system_state === form.status)?.id || ''}
                            disabled={!inventory || !!branchLocked}
                            onChange={event => {
                                const selected = statuses.find(item => item.id === event.target.value);
                                if (selected) setAssetForm(previous => ({
                                    ...previous,
                                    status: selected.system_state,
                                    asset_status_id: selected.id,
                                    employee_id: selected.system_state === 'active' ? previous.employee_id : '',
                                }));
                            }}
                        >
                            {!statuses.length && <option value="">{$ui('Loading...')}</option>}
                            {statuses.filter(item => item.is_active || item.id === form.asset_status_id).map(item =>
                                <option key={item.id} value={item.id} disabled={!item.is_active}>
                                    {item.name}{!item.is_active ? ` (${$ui('Inactive')})` : ''}
                                </option>)}
                        </AssetSelect>,
                    )}
                    {inventory && form.status === 'active' && field(
                        'asset-employee',
                        'Assigned To',
                        <AssetSelect
                            id="asset-employee"
                            required
                            disabled={!!branchLocked}
                            value={form.employee_id}
                            onChange={event => set('employee_id', event.target.value)}
                        >
                            <option value="">{$ui('Select employee')}</option>
                            {form.employee_id && !employees.some(employee => employee.id === form.employee_id) &&
                                <option value={form.employee_id}>{$ui('Current assignee')}</option>}
                            {employees.filter(employee => canReceiveAssets(employee) || employee.id === form.employee_id).map(employee => (
                                <option key={employee.id} value={employee.id} disabled={!canReceiveAssets(employee)}>
                                    {personName(employee)}{employee.employee_code ? ` (${employee.employee_code})` : ''}
                                </option>
                            ))}
                        </AssetSelect>,
                        false,
                        true,
                    )}
                    {inventory &&
                        field(
                            'asset-specs',
                            'Specs',
                            <textarea
                                id="asset-specs"
                                placeholder={$ui('e.g. Intel Core i5, 16GB RAM, 512GB SSD')}
                                maxLength={2000}
                                rows={3}
                                value={form.specs}
                                onChange={(event) => set('specs', event.target.value)}
                            />,
                            'full',
                        )}
                    {(!editing || !inventory) &&
                        policy.quantity &&
                        field(
                            'asset-quantity',
                            'Quantity',
                            <div>
                                <input
                                    id="asset-quantity"
                                    placeholder={$ui('e.g. 1')}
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
                        'full',
                        mode === 'purchase',
                    )}
                </div>
                {!refreshingSites && !sites.length && (
                    <p className="asset-inventory-hint">{$ui('No sites configured for this business unit.')}</p>
                )}
                {!refreshingSites && !conditions.length && (
                    <p className="asset-inventory-hint">
                        {$ui('No active conditions. Add a condition in Asset Inventory settings.')}
                    </p>
                )}
            </section>
            <section aria-labelledby="asset-financial-heading">
                <h3 id="asset-financial-heading">{$ui('Financial & Lifecycle')}</h3>
                <div className="asset-inventory-grid asset-inventory-thirds">
                    {years('asset-lifecycle-years', 'Lifecycle Period', 'lifecycle_years', 200)}
                    {text('asset-vendor-supplier', 'Vendor / Supplier', 'vendor_supplier')}
                    {inventory && field(
                        'asset-vendor-phone',
                        'Vendor Contact',
                        // Phone and Telegram share one row, two columns.
                        <div className="asset-inventory-pair">
                            <input
                                id="asset-vendor-phone"
                                aria-label={$ui('Vendor Phone')}
                                placeholder={$ui('Phone: e.g. 012 345 678')}
                                value={form.vendor_phone}
                                onChange={(event) => set('vendor_phone', event.target.value)}
                                maxLength={40}
                                inputMode="tel"
                            />
                            <input
                                id="asset-vendor-telegram"
                                aria-label={$ui('Vendor Telegram')}
                                placeholder={$ui('Telegram: e.g. @ptc_computer')}
                                value={form.vendor_telegram}
                                onChange={(event) => set('vendor_telegram', event.target.value)}
                                maxLength={64}
                            />
                        </div>,
                    )}
                    {inventory && field(
                        'asset-purchase-date',
                        'Purchase Date',
                        <DatePickerDMY
                            id="asset-purchase-date"
                            placeholder="DD/MM/YYYY"
                            value={form.purchase_date}
                            onChange={(value) => set('purchase_date', value)}
                        />,
                    )}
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
                                placeholder={$ui('e.g. 450.00')}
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
                    {field(
                            'asset-warranty-months',
                            'Warranty Period',
                            <div className="asset-inventory-unit">
                                <input
                                    id="asset-warranty-months"
                                    placeholder={$ui('e.g. 12')}
                                    disabled={repair}
                                    type="number"
                                    min="0"
                                    max="1200"
                                    step="1"
                                    required={warrantyRequired}
                                    value={form.warranty_months}
                                    onChange={(event) => set('warranty_months', event.target.value)}
                                />
                                <span>{$ui('months')}</span>
                            </div>,
                            false,
                            warrantyRequired,
                        )}
                    {field(
                            'asset-warranty-from',
                            'Warranty From',
                            <DatePickerDMY
                                id="asset-warranty-from"
                                placeholder="DD/MM/YYYY"
                                disabled={repair}
                                required={warrantyRequired || form.warranty_months !== ''}
                                value={form.warranty_from}
                                onChange={(value) => set('warranty_from', value)}
                            />,
                            false,
                            warrantyRequired || form.warranty_months !== '',
                        )}
                    {field(
                            'asset-warranty-to',
                            'Warranty To',
                            <DatePickerDMY
                                id="asset-warranty-to"
                                placeholder="DD/MM/YYYY"
                                disabled={repair}
                                required={warrantyRequired || form.warranty_months !== ''}
                                value={form.warranty_to}
                                min={form.warranty_from || undefined}
                                onChange={(value) => set('warranty_to', value)}
                            />,
                            false,
                            warrantyRequired || form.warranty_months !== '',
                        )}
                </div>
                <p className="asset-inventory-hint">
                    {$ui(warrantyRequired ? '12 months = 1 year. The dates define the exact warranty period.' : 'Warranty is optional. Leave the period and dates blank if no warranty applies.')}
                </p>
            </section>
        </div>
    );
}
