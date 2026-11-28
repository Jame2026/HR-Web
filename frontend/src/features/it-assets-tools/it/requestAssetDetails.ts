import type { AssetFormState, ITAsset } from './types';
import { INITIAL_ASSET_FORM } from './constants/assetConstants';
import { warrantyMonths, warrantyPayload } from './warrantyDates';

export function requestFormForAsset(asset: ITAsset, branchId: string): AssetFormState {
    return {
        ...INITIAL_ASSET_FORM,
        ...asset,
        name: asset.branch_model || asset.name,
        branch_id: branchId,
        quantity: 1,
        asset_tag: asset.asset_tag || '',
        type: asset.type || '',
        category: asset.category || '',
        use_for: asset.use_for || '',
        brand: asset.brand || '',
        branch_model: asset.branch_model || '',
        specs: asset.specs || '',
        lifecycle_years: asset.lifecycle_years ?? '',
        vendor_supplier: '',
        price: '',
        price_currency: asset.price_currency || 'USD',
        warranty_years: asset.warranty_years ?? '',
        warranty_months: warrantyMonths(asset),
        warranty_from: asset.warranty_from?.slice(0, 10) || '',
        warranty_to: asset.warranty_to?.slice(0, 10) || '',
        purchase_date: asset.purchase_date?.slice(0, 10) || '',
        description: asset.description || '',
        condition: asset.condition || '',
        site: asset.site || '',
        serial_number: asset.serial_number || '',
        employee_id: asset.employee_id || '',
        photo_url: null,
        attachments: [],
    };
}

export function purchaseAssetDetails(form: AssetFormState) {
    return {
        name: form.name.trim(),
        type: form.type || null,
        category: form.category || null,
        use_for: form.use_for || null,
        lifecycle_years: form.lifecycle_years === '' ? null : Number(form.lifecycle_years),
        vendor_supplier: form.vendor_supplier.trim() || null,
        price: Number(form.price),
        price_currency: form.price_currency,
        ...warrantyPayload(form),
        serial_number: form.serial_number.trim() || null,
        asset_tag: form.asset_tag.trim() || null,
        site: form.site || null,
        condition: form.condition || null,
        description: form.description.trim(),
        purchase_date: form.purchase_date || null,
        photo_url: form.photo_url || null,
    };
}
