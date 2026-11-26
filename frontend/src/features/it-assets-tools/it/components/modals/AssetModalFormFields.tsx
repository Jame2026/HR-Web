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
  existingSite?: string;
  workSites?: Array<{ id: string; name: string; branch_id: string | null }>;
  activeBranchName?: string | null;
  onRefreshSites?: () => void;
  refreshingSites: boolean;
  branchLocked?: boolean;
  editing?: boolean;
  automaticTag?: string;
}

export function AssetModalFormFields({ categories, assetForm: form, setAssetForm, branches, conditions,
  existingCondition, existingPurpose, purposes = [], existingSite, workSites = [], onRefreshSites, refreshingSites, branchLocked, editing, automaticTag }: Props) {
  const $ui = useUiText();
  const policy = categoryPolicy(categories, form.category, form.type);
  const set = (field: keyof AssetFormState, value: string) => setAssetForm(previous =>
    field === 'warranty_months' || field === 'warranty_from' || field === 'warranty_to'
      ? updateWarrantyDates(previous, field, value) : { ...previous, [field]: value });
  const field = (id: string, label: string, control: ReactNode, wide = false) => <div className={`asset-inventory-field${wide ? ' asset-inventory-wide' : ''}`}>
    <label htmlFor={id}>{$ui(label)}</label>{control}
  </div>;
  const text = (id: string, label: string, key: keyof AssetFormState, maxLength = 255, required = false) => field(id, label,
    <input id={id} value={String(form[key] ?? '')} onChange={event => set(key, event.target.value)} maxLength={maxLength} required={required} />);
  const years = (id: string, label: string, key: 'lifecycle_years', max: number) => field(id, label,
    <div className="asset-inventory-unit"><input id={id} type="number" min="0" max={max} step="1" value={form[key]} onChange={event => set(key, event.target.value)} /><span>{$ui('years')}</span></div>);
  const sites = workSites.filter(site => site.branch_id === form.branch_id);
  const selectedCategory = form.category ? categories.find(category => category.id === assetCategoryId({ category: form.category }, categories)) : undefined;
  const categoryType = selectedCategory?.subType ?? (editing ? form.type : '');
  return <div className="asset-inventory-sections">
    <section aria-labelledby="asset-identification-heading">
      <h3 id="asset-identification-heading">{$ui('Asset Identification')}</h3>
      <div className="asset-inventory-grid">
        {field('asset-branch', 'Business Unit (BU)', <select id="asset-branch" required disabled={branchLocked} value={form.branch_id} onChange={event => setAssetForm(previous => ({ ...previous, branch_id: event.target.value, category: '', type: '', use_for: '', quantity: 1, site: '', condition: '', employee_id: '', status: previous.employee_id ? 'inventory' : previous.status }))}>
          <option value="">{$ui('Select business unit')}</option>{branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select>, true)}
        {field('asset-type', 'Type', <input id="asset-type" readOnly value={categoryType} />)}
        {policy.serial && text('asset-serial-number', 'Serial Number', 'serial_number', 255, policy.configured)}
        {field('asset-category', 'Category', <select id="asset-category" required value={form.category} onChange={event => setAssetForm(previous => ({ ...previous, category: event.target.value, type: categories.find(category => category.name === event.target.value)?.subType || '', quantity: 1 }))}>
          <option value="">{$ui('Select category')}</option>{[...new Set([...categories.filter(category => category.status !== 'Inactive').map(category => category.name), form.category].filter(Boolean))].map(category => <option key={category} value={category}>{category}</option>)}
        </select>, true)}
        {field('asset-use-for', 'Use For', <select id="asset-use-for" disabled={refreshingSites} value={form.use_for} onChange={event => set('use_for', event.target.value)}><option value="">{$ui('Select purpose')}</option>{existingPurpose && !purposes.some(purpose => purpose.name === existingPurpose) && <option value={existingPurpose}>{existingPurpose}</option>}{purposes.map(purpose => <option key={purpose.id} value={purpose.name}>{purpose.name}</option>)}</select>, true)}
        {!editing && policy.quantity && field('asset-quantity', 'Quantity', <div><input id="asset-quantity" type="number" min="1" max={policy.serial ? 1 : 100} step="1" required value={form.quantity} onChange={event => set('quantity', event.target.value)} /><p className="asset-inventory-hint">{$ui(policy.serial ? 'Enter serial-tracked assets one unit at a time.' : 'Each unit gets its own inventory and assignment history. Cost is per unit.')}</p></div>)}
      </div>
    </section>
    <section aria-labelledby="asset-financial-heading">
      <h3 id="asset-financial-heading">{$ui('Financial & Lifecycle')}</h3>
      <div className="asset-inventory-grid asset-inventory-thirds">
        {years('asset-lifecycle-years', 'Lifecycle Period', 'lifecycle_years', 200)}
        {text('asset-vendor-supplier', 'Vendor / Supplier', 'vendor_supplier')}
        {field('asset-price', 'Asset Cost', <div className="asset-inventory-unit"><select aria-label={$ui('Asset cost currency')} value={form.price_currency} onChange={event => set('price_currency', event.target.value)}>{[...new Set(['USD', 'KHR', form.price_currency].filter(Boolean))].map(currency => <option key={currency} value={currency}>{currency}</option>)}</select><input id="asset-price" type="number" min="0" max="9999999999.99" step="0.01" value={form.price} onChange={event => set('price', event.target.value)} /></div>)}
      </div>
    </section>
    {policy.warranty && <section aria-labelledby="asset-timing-heading">
      <h3 id="asset-timing-heading">{$ui('Asset Timing')}</h3>
      <div className="asset-inventory-grid asset-inventory-thirds">
        {field('asset-warranty-months', 'Warranty Period', <div className="asset-inventory-unit"><input id="asset-warranty-months" type="number" min="0" max="1200" step="1" required={policy.configured} value={form.warranty_months} onChange={event => set('warranty_months', event.target.value)} /><span>{$ui('months')}</span></div>)}
        {field('asset-warranty-from', 'Warranty From', <input id="asset-warranty-from" type="date" required={policy.configured || form.warranty_months !== ""} value={form.warranty_from} onChange={event => set('warranty_from', event.target.value)} />)}
        {field('asset-warranty-to', 'Warranty To', <input id="asset-warranty-to" type="date" required={policy.configured || form.warranty_months !== ""} value={form.warranty_to} min={form.warranty_from || undefined} onChange={event => set('warranty_to', event.target.value)} />)}
      </div>
      <p className="asset-inventory-hint">{$ui('12 months = 1 year. The dates define the exact warranty period.')}</p>
    </section>}
    <section aria-labelledby="asset-responsibility-heading">
      <h3 id="asset-responsibility-heading">{$ui('Responsibility & Location')}</h3>
      <div className="asset-inventory-grid asset-inventory-thirds">
        {text('asset-name', 'Asset Name', 'name', 255, true)}
        {policy.tagging && field('asset-tag', 'Asset Tag ID', <input id="asset-tag" readOnly={automaticTag !== undefined} disabled={Number(form.quantity) > 1 && automaticTag === undefined} value={automaticTag ?? (Number(form.quantity) > 1 ? '' : form.asset_tag || '')} maxLength={100} placeholder={automaticTag === undefined ? $ui('Generated if left blank') : undefined} onChange={event => set('asset_tag', event.target.value)} />)}
        {field('asset-site', 'Physical Location / Branch', <div className="asset-inventory-location"><select id="asset-site" required disabled={refreshingSites} value={form.site} onChange={event => set('site', event.target.value)}>
          <option value="">{$ui('Select location')}</option>{existingSite && !sites.some(site => site.name === existingSite) && <option value={existingSite}>{existingSite}</option>}{sites.map(site => <option key={site.id} value={site.name}>{site.name}</option>)}
        </select><button type="button" aria-label={$ui('Refresh Sites')} onClick={onRefreshSites} disabled={refreshingSites}><i className={`ri-refresh-line ${refreshingSites ? 'animate-spin' : ''}`} aria-hidden="true" /></button></div>)}
      </div>
      {!refreshingSites && !sites.length && <p className="asset-inventory-hint">{$ui('No sites configured for this business unit.')}</p>}
    </section>
    <section aria-labelledby="asset-condition-heading">
      <h3 id="asset-condition-heading">{$ui('Condition & Remark')}</h3>
      <div className="asset-inventory-grid asset-inventory-halves">
        {field('asset-condition', 'Condition', <select id="asset-condition" required disabled={refreshingSites} value={form.condition} onChange={event => set('condition', event.target.value)}>
          <option value="">{$ui('Select condition')}</option>{existingCondition && !conditions.some(condition => condition.name === existingCondition) && <option value={existingCondition}>{existingCondition}</option>}{conditions.map(condition => <option key={condition.id} value={condition.name}>{condition.name}</option>)}
        </select>)}
        {field('asset-description', 'Remark', <textarea id="asset-description" rows={3} value={form.description} placeholder={$ui('Laptop + Charger + Mouse + Pad + Bag')} onChange={event => set('description', event.target.value)} />)}
      </div>
      {!refreshingSites && !conditions.length && <p className="asset-inventory-hint">{$ui('No active conditions. Add a condition in Asset Inventory settings.')}</p>}
    </section>
  </div>;
}
