export interface AssetImportRow {
  name: string; asset_tag: string | null; category: string | null; type: string;
  serial_number: string | null; purchase_date: string | null; description: string | null;
  condition: string | null; price: number; price_currency: string; site: string | null;
  status: 'inventory' | 'maintenance' | 'retired';
}

const normalize = (value: unknown) => String(value ?? '').trim();
const key = (value: unknown) => normalize(value).toLowerCase().replace(/[\s_#]+/g, ' ').trim();
const aliases: Record<string, string> = {
  'asset name': 'name', 'tag': 'asset tag', 'tag number': 'asset tag',
  'serial': 'serial number', 'price currency': 'currency', 'location': 'site',
};
const headerKey = (value: unknown) => aliases[key(value)] || key(value);

export function parseAssetImport(data: unknown[][], existingTags: Array<string | null> = [], date1904 = false) {
  const errors: string[] = [];
  const headers = (data[0] || []).map(headerKey);
  if (!headers.includes('name')) errors.push('The file needs a Name or Asset Name column.');
  const nonempty = headers.filter(Boolean);
  if (new Set(nonempty).size !== nonempty.length) errors.push('Column names must be unique.');
  const rows = data.slice(1).map((cells, index) => ({ cells, row: index + 2 }))
    .filter(({ cells }) => cells.some(cell => normalize(cell)));
  if (!rows.length) errors.push('The file contains no asset rows.');
  if (rows.length > 100) errors.push('Import up to 100 assets at a time.');
  const seen = new Set(existingTags.filter(Boolean).map(tag => tag!.trim().toLowerCase()));
  const assets = rows.slice(0, 100).map(({ cells, row }) => {
    const values = new Map(headers.map((header, index) => [header, cells[index]]));
    const text = (header: string) => normalize(values.get(header));
    const report = (message: string) => errors.push(`Row ${row}: ${message}`);
    const limits: Record<string, number> = { name: 255, 'asset tag': 100, category: 100, type: 100, 'serial number': 255, condition: 100, currency: 10, site: 255 };
    for (const [header, limit] of Object.entries(limits)) if (text(header).length > limit) report(`${header} must be ${limit} characters or fewer.`);
    if (!text('name')) report('Name is required.');
    const tag = text('asset tag');
    if (tag && seen.has(tag.toLowerCase())) report(`Asset tag "${tag}" is already used.`);
    if (tag) seen.add(tag.toLowerCase());
    const priceText = text('price');
    const price = priceText ? Number(priceText) : 0;
    if (!Number.isFinite(price) || price < 0 || price > 9999999999.99 || !/^\d+(\.\d{1,2})?$/.test(priceText || '0')) report('Price must be a nonnegative number with at most two decimal places.');
    const status = text('status').toLowerCase() || 'inventory';
    if (!['inventory', 'maintenance', 'retired'].includes(status)) report('Status must be inventory, maintenance, or retired. Assign assets after importing.');
    const rawDate = values.get('purchase date');
    let date = text('purchase date');
    // Excel stores calendar dates as day numbers in the 1900 date system.
    const serial = typeof rawDate === 'number' || /^\d{1,7}(\.\d+)?$/.test(date) ? Number(rawDate) : NaN;
    if (Number.isFinite(serial) && serial >= (date1904 ? 0 : 1) && serial <= 2958465) {
      const offset = !date1904 && serial < 60 ? serial + 1 : serial;
      date = new Date((date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)) + Math.floor(offset) * 86400000).toISOString().slice(0, 10);
      if (!date1904 && Math.floor(serial) === 60) report('Purchase date is not a valid calendar date.');
    }
    if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) report('Purchase Date must be a valid date in YYYY-MM-DD format.');
    if (text('assigned employee') && !['unassigned', '—'].includes(text('assigned employee').toLowerCase())) report('Import unassigned assets only; use Asset Assignments for handovers.');
    return {
      name: text('name'), asset_tag: tag || null, category: text('category') || null, type: text('type') || 'Other',
      serial_number: text('serial number') || null, purchase_date: date || null, description: text('description') || null,
      condition: text('condition') || null, price, price_currency: text('currency') || 'USD', site: text('site') || null,
      status: status as AssetImportRow['status'],
    };
  });
  return { assets, errors };
}

export const ASSET_IMPORT_HEADERS = ['Name', 'Asset Tag', 'Category', 'Type', 'Serial Number', 'Purchase Date', 'Description', 'Condition', 'Price', 'Currency', 'Site', 'Status'];
