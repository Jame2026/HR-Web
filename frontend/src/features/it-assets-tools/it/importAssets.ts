import { categoryPolicy } from './categoryPolicy';
import type { AssetCategoryCardConfig } from './constants';
import type { AssetStatusDefinition } from './types';
import { WARRANTY_MONTHS_HEADER, updateWarrantyDates, warrantyMonths } from './warrantyDates';
export interface AssetImportRow {
    quantity?: number;
    warranty_years?: number | null;
    warranty_from?: string | null;
    warranty_to?: string | null;
    name: string;
    asset_tag: string | null;
    category: string | null;
    type: string;
    serial_number: string | null;
    brand?: string;
    branch_model?: string;
    specs?: string;
    purchase_date: string | null;
    description: string | null;
    condition: string | null;
    price: number;
    price_currency: string;
    site: string | null;
    status: 'inventory' | 'maintenance' | 'retired';
    /** Saved status chosen by name (e.g. a custom "Damaged"); omitted means the system default for `status`. */
    asset_status_id?: string;
    use_for?: string | null;
    phone_number?: string | null;
    condition_notes?: string | null;
    lifecycle_years?: number | null;
    vendor_supplier?: string | null;
    vendor_phone?: string | null;
    vendor_telegram?: string | null;
}

const normalize = (value: unknown) => String(value ?? '').trim();
const key = (value: unknown) =>
    normalize(value)
        .toLowerCase()
        .replace(/[\s_#]+/g, ' ')
        .trim();
const aliases: Record<string, string> = {
    'asset name': 'name',
    'asset model': 'model',
    tag: 'asset tag',
    'tag number': 'asset tag',
    serial: 'serial number',
    'branch model': 'model',
    'price currency': 'currency',
    location: 'site',
    // Column names used by the Register Asset export / template.
    'asset cost': 'price',
    accessory: 'description',
    'physical location / branch': 'site',
    'physical location': 'site',
    'warranty period (years)': 'warranty year',
    'warranty period': 'warranty year',
    [WARRANTY_MONTHS_HEADER.toLowerCase()]: 'warranty months',
    'lifecycle period (years)': 'lifecycle',
    'lifecycle period': 'lifecycle',
    'assigned to': 'assigned employee',
};
/** Status as the export writes it (catalog names) or as system states. */
const STATUS_NAMES: Record<string, AssetImportRow['status']> = {
    inventory: 'inventory',
    available: 'inventory',
    'in stock': 'inventory',
    maintenance: 'maintenance',
    'under repair': 'maintenance',
    'in repair': 'maintenance',
    repair: 'maintenance',
    retired: 'retired',
    'retired / decommissioned': 'retired',
};
/** Accepts DD-MM-YYYY or DD/MM/YYYY (export format) and returns YYYY-MM-DD; other text is returned as is. */
const isoDate = (value: string) => {
    const match = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(value);
    return match ? `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}` : value;
};
const headerKey = (value: unknown) => aliases[key(value)] || key(value);

export function parseAssetImport(
    data: unknown[][],
    existingTags: Array<string | null> = [],
    date1904 = false,
    categories?: AssetCategoryCardConfig[],
    statusDefinitions: Pick<AssetStatusDefinition, 'id' | 'name' | 'system_state' | 'is_active' | 'is_system'>[] = [],
    /** Active saved Brand / Use For names; leave a list out to skip that check (e.g. purposes never configured). */
    catalogs: { brands?: string[]; purposes?: string[] } = {},
) {
    // Match saved names case-insensitively and send the saved spelling, which the server compares exactly.
    const lookup = (names?: string[]) => names && new Map(names.map((name) => [name.trim().toLowerCase(), name]));
    const brandNames = lookup(catalogs.brands);
    const purposeNames = lookup(catalogs.purposes);
    const errors: string[] = [];
    // Custom status names (as the export writes them) map to their lifecycle state.
    const statusNames: Record<string, AssetImportRow['status'] | 'active'> = { ...STATUS_NAMES, assigned: 'active' };
    const savedStatuses = new Map(statusDefinitions.map((definition) => [definition.name.trim().toLowerCase(), definition]));
    for (const definition of statusDefinitions)
        statusNames[definition.name.trim().toLowerCase()] = definition.system_state as AssetImportRow['status'] | 'active';
    // The export / template has a section title row above the column names; legacy files start with the names.
    const hasModel = (row?: unknown[]) => (row || []).map(headerKey).some((header) => header === 'model' || header === 'name');
    const headerRow = !hasModel(data[0]) && hasModel(data[1]) ? 1 : 0;
    const headers = (data[headerRow] || []).map(headerKey);
    if (!headers.includes('model') && !headers.includes('name'))
        errors.push('The file needs an Asset Model column or a legacy Name column.');
    const nonempty = headers.filter(Boolean);
    if (new Set(nonempty).size !== nonempty.length) errors.push('Column names must be unique.');
    const rows = data
        .slice(headerRow + 1)
        .map((cells, index) => ({ cells, row: index + headerRow + 2 }))
        .filter(({ cells }) => cells.some((cell) => normalize(cell)));
    if (!rows.length) errors.push('The file contains no asset rows.');
    if (rows.length > 100) errors.push('Import up to 100 assets at a time.');
    const seen = new Set(existingTags.filter(Boolean).map((tag) => tag!.trim().toLowerCase()));
    const assets = rows.slice(0, 100).map(({ cells, row }) => {
        const values = new Map(headers.map((header, index) => [header, cells[index]]));
        const text = (header: string) => normalize(values.get(header));
        const report = (message: string) => errors.push(`Row ${row}: ${message}`);
        const limits: Record<string, number> = {
            name: 255,
            'asset tag': 100,
            category: 100,
            type: 100,
            'serial number': 255,
            brand: 255,
            model: 255,
            specs: 2000,
            condition: 100,
            currency: 10,
            site: 255,
            'use for': 255,
            'phone number': 40,
            'condition notes': 2000,
            'vendor / supplier': 255,
            'vendor phone': 40,
            'vendor telegram': 64,
        };
        for (const [header, limit] of Object.entries(limits))
            if (text(header).length > limit) report(`${header} must be ${limit} characters or fewer.`);
        const model = text('model');
        const name = model || text('name');
        if (!name) report('Asset Model is required.');
        const tag = text('asset tag');
        if (tag && seen.has(tag.toLowerCase())) report(`Asset tag "${tag}" is already used.`);
        if (tag) seen.add(tag.toLowerCase());
        const priceText = text('price').replace(/,/g, '');
        const price = priceText ? Number(priceText) : 0;
        if (
            !Number.isFinite(price) ||
            price < 0 ||
            price > 9999999999.99 ||
            !/^\d+(\.\d{1,2})?$/.test(priceText || '0')
        )
            report('Asset Cost must be a nonnegative number with at most two decimal places.');
        const statusText = text('status').toLowerCase();
        const mapped = statusText ? statusNames[statusText] : 'inventory';
        const status = mapped === 'inventory' || mapped === 'maintenance' || mapped === 'retired' ? mapped : undefined;
        if (mapped === 'active')
            report('Assigned assets cannot be imported. Import them as Available, then assign them in Asset Assignments.');
        else if (!status)
            report('Status must be Available, Under Repair, Retired or a saved status for those states.');
        const savedStatus = status ? savedStatuses.get(statusText) : undefined;
        if (savedStatus && !savedStatus.is_active) report(`Status "${savedStatus.name}" is inactive in Settings.`);
        const dateValue = (header: string) => {
            const rawDate = values.get(header);
            let date = isoDate(text(header));
            const serial = typeof rawDate === 'number' || /^\d{1,7}(\.\d+)?$/.test(date) ? Number(rawDate) : NaN;
            if (Number.isFinite(serial) && serial >= (date1904 ? 0 : 1) && serial <= 2958465) {
                const offset = !date1904 && serial < 60 ? serial + 1 : serial;
                date = new Date(
                    (date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)) + Math.floor(offset) * 86400000,
                )
                    .toISOString()
                    .slice(0, 10);
                if (!date1904 && Math.floor(serial) === 60) report(`${header} is not a valid calendar date.`);
            }
            if (
                date &&
                (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
                    !Number.isFinite(Date.parse(date)) ||
                    new Date(date).toISOString().slice(0, 10) !== date)
            )
                report(`${header} must be a valid date (DD-MM-YYYY or YYYY-MM-DD).`);
            return date;
        };
        const date = dateValue('purchase date');
        if (text('assigned employee') && !['unassigned', '—'].includes(text('assigned employee').toLowerCase()))
            report('Import unassigned assets only; use Asset Assignments for handovers.');
        const policy = categories ? categoryPolicy(categories, text('category'), text('type')) : null;
        const quantity = text('quantity') ? Number(text('quantity')) : 1;
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100)
            report('Quantity must be a whole number between 1 and 100.');
        if (policy && !policy.configured) report('Select a saved category for this business unit.');
        if (policy && quantity > 1 && (!policy.quantity || policy.serial))
            report('Bulk quantity requires Manage Quantity and no serial tracking.');
        if (quantity > 1 && tag) report('Leave tags blank for bulk rows.');
        if (policy?.serial && !text('serial number')) report('Serial Number is required for this category.');
        if (policy && !policy.serial && text('serial number')) report('Serial tracking is disabled for this category.');
        if (policy && !policy.tagging && tag) report('Tag tracking is disabled for this category.');
        let warrantyFrom = dateValue('warranty from'),
            warrantyTo = dateValue('warranty to');
        let warrantyYears = text('warranty year') ? Number(text('warranty year')) : null;
        const monthsText = text('warranty months');
        if (monthsText) {
            const months = Number(monthsText);
            if (!Number.isInteger(months) || months < 0 || months > 1200) {
                report('Warranty Period must be a whole number of months between 0 and 1200.');
            } else {
                warrantyYears = Math.floor(months / 12);
                if (!warrantyFrom || !warrantyTo) {
                    const warranty = updateWarrantyDates({
                        warranty_months: '',
                        warranty_years: '',
                        warranty_from: warrantyFrom || (!warrantyTo ? date : ''),
                        warranty_to: warrantyTo,
                    }, 'warranty_months', monthsText);
                    warrantyFrom = warranty.warranty_from;
                    warrantyTo = warranty.warranty_to;
                }
                if (warrantyMonths({ warranty_from: warrantyFrom, warranty_to: warrantyTo }) !== months) {
                    report('Warranty Period (months) must match the warranty dates.');
                }
            }
        }
        if (warrantyYears !== null && (!Number.isInteger(warrantyYears) || warrantyYears < 0 || warrantyYears > 100))
            report('Warranty Period must be a whole number of years between 0 and 100.');
        const lifecycleYears = text('lifecycle') ? Number(text('lifecycle')) : null;
        if (lifecycleYears !== null && (!Number.isInteger(lifecycleYears) || lifecycleYears < 0 || lifecycleYears > 200))
            report('Lifecycle Period must be a whole number of years between 0 and 200.');
        for (const date of [warrantyFrom, warrantyTo])
            if (
                date &&
                (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
                    !Number.isFinite(Date.parse(date)) ||
                    new Date(date).toISOString().slice(0, 10) !== date)
            )
                report('Warranty dates must be valid dates (DD-MM-YYYY or YYYY-MM-DD).');
        if (warrantyFrom && warrantyTo && warrantyTo < warrantyFrom)
            report('Warranty To cannot be before Warranty From.');
        let brand = text('brand');
        if (brand && brandNames) {
            const saved = brandNames.get(brand.toLowerCase());
            if (saved) brand = saved;
            else report(`Brand "${brand}" is not an active brand in Settings.`);
        }
        let useFor = text('use for');
        if (useFor && purposeNames) {
            const saved = purposeNames.get(useFor.toLowerCase());
            if (saved) useFor = saved;
            else report(`Use For "${useFor}" is not an active option in Settings.`);
        }
        const specs = text('specs');
        return {
            ...(brand ? { brand } : {}),
            ...(model ? { branch_model: model } : {}),
            ...(specs ? { specs } : {}),
            quantity,
            warranty_years: warrantyYears,
            warranty_from: warrantyFrom || null,
            warranty_to: warrantyTo || null,
            name,
            asset_tag: tag || null,
            category: text('category') || null,
            type: text('type') || 'Other',
            serial_number: text('serial number') || null,
            purchase_date: date || null,
            description: text('description') || null,
            condition: text('condition') || null,
            price,
            price_currency: text('currency') || 'USD',
            site: text('site') || null,
            status: status || 'inventory',
            // System statuses resolve on the server; custom ones keep their exact definition.
            ...(savedStatus && !savedStatus.is_system ? { asset_status_id: savedStatus.id } : {}),
            use_for: useFor || null,
            phone_number: text('phone number') || null,
            condition_notes: text('condition notes') || null,
            lifecycle_years: lifecycleYears,
            vendor_supplier: text('vendor / supplier') || null,
            vendor_phone: text('vendor phone') || null,
            vendor_telegram: text('vendor telegram') || null,
        };
    });
    if (assets.reduce((count, asset) => count + asset.quantity, 0) > 100)
        errors.push('Import up to 100 physical units at a time.');
    return { assets, errors };
}
