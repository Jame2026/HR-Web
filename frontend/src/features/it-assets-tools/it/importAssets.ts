import { categoryPolicy } from './categoryPolicy';
import type { AssetCategoryCardConfig } from './constants';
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
};
const headerKey = (value: unknown) => aliases[key(value)] || key(value);

export function parseAssetImport(
    data: unknown[][],
    existingTags: Array<string | null> = [],
    date1904 = false,
    categories?: AssetCategoryCardConfig[],
) {
    const errors: string[] = [];
    const headers = (data[0] || []).map(headerKey);
    if (!headers.includes('model') && !headers.includes('name'))
        errors.push('The file needs an Asset Model column or a legacy Name column.');
    const nonempty = headers.filter(Boolean);
    if (new Set(nonempty).size !== nonempty.length) errors.push('Column names must be unique.');
    const rows = data
        .slice(1)
        .map((cells, index) => ({ cells, row: index + 2 }))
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
        };
        for (const [header, limit] of Object.entries(limits))
            if (text(header).length > limit) report(`${header} must be ${limit} characters or fewer.`);
        const model = text('model');
        const name = model || text('name');
        if (!name) report('Asset Model is required.');
        const tag = text('asset tag');
        if (tag && seen.has(tag.toLowerCase())) report(`Asset tag "${tag}" is already used.`);
        if (tag) seen.add(tag.toLowerCase());
        const priceText = text('price');
        const price = priceText ? Number(priceText) : 0;
        if (
            !Number.isFinite(price) ||
            price < 0 ||
            price > 9999999999.99 ||
            !/^\d+(\.\d{1,2})?$/.test(priceText || '0')
        )
            report('Price must be a nonnegative number with at most two decimal places.');
        const status = text('status').toLowerCase() || 'inventory';
        if (!['inventory', 'maintenance', 'retired'].includes(status))
            report('Status must be inventory, maintenance, or retired. Assign assets after importing.');
        const dateValue = (header: string) => {
            const rawDate = values.get(header);
            let date = text(header);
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
                report(`${header} must be a valid date in YYYY-MM-DD format.`);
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
        const warrantyFrom = dateValue('warranty from'),
            warrantyTo = dateValue('warranty to');
        const warrantyYears = text('warranty year') ? Number(text('warranty year')) : null;
        if (policy?.warranty && (warrantyYears === null || !warrantyFrom || !warrantyTo))
            report('Warranty Year, From and To are required for this category.');
        if (policy && !policy.warranty && (warrantyYears !== null || warrantyFrom || warrantyTo))
            report('Warranty tracking is disabled for this category.');
        if (warrantyYears !== null && (!Number.isInteger(warrantyYears) || warrantyYears < 0 || warrantyYears > 100))
            report('Warranty Year must be a whole number between 0 and 100.');
        for (const date of [warrantyFrom, warrantyTo])
            if (
                date &&
                (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
                    !Number.isFinite(Date.parse(date)) ||
                    new Date(date).toISOString().slice(0, 10) !== date)
            )
                report('Warranty dates must use valid YYYY-MM-DD dates.');
        if (warrantyFrom && warrantyTo && warrantyTo < warrantyFrom)
            report('Warranty To cannot be before Warranty From.');
        const brand = text('brand');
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
            status: status as AssetImportRow['status'],
        };
    });
    if (assets.reduce((count, asset) => count + asset.quantity, 0) > 100)
        errors.push('Import up to 100 physical units at a time.');
    return { assets, errors };
}

export const ASSET_IMPORT_HEADERS = [
    'Asset Model',
    'Asset Tag',
    'Category',
    'Type',
    'Serial Number',
    'Purchase Date',
    'Description',
    'Condition',
    'Price',
    'Currency',
    'Site',
    'Status',
    'Quantity',
    'Warranty Year',
    'Warranty From',
    'Warranty To',
    'Brand',
    'Specs',
];
