import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAssetRegisterXlsx } from '../src/features/it-assets-tools/it/exports/exportITAssetsXLSX';
import { readAssetImportFile } from '../src/features/it-assets-tools/it/readAssetImportFile';
import { parseAssetImport } from '../src/features/it-assets-tools/it/importAssets';
import type { ITAsset } from '../src/features/it-assets-tools/it/types';

const asset = {
    id: 'a1', name: 'inspiron', branch_model: 'inspiron', brand: 'Dell', asset_tag: 'UNI-001', serial_number: '97ZRJ64',
    phone_number: '012 345 678', use_for: 'Office Work', specs: 'CPU : AMD\nRAM : 16GB', category: 'Laptop', type: 'Equipment',
    site: 'UNI Building', condition: 'Used', condition_notes: 'good', status: 'inventory', description: 'Charger + Mouse',
    lifecycle_years: 10, vendor_supplier: 'CC-Computer', vendor_phone: '015 646 581', vendor_telegram: 'cccomputer',
    price: 1200.5, price_currency: 'USD', purchase_date: '2025-01-01', warranty_years: 1,
    warranty_from: '2025-01-01', warranty_to: '2025-12-31', created_at: '2026-12-10T03:00:00Z',
    branch_id: 'b1', employee_id: null, branches: { name: 'UNI Holding' },
} as unknown as ITAsset;

test('a Register Asset export reads back through the importer with every importable field', async () => {
    const file = await readAssetImportFile(buildAssetRegisterXlsx([asset]));
    const { assets, errors } = parseAssetImport(file.data, [], file.date1904);
    assert.deepEqual(errors, []);
    assert.equal(assets.length, 1);
    assert.deepEqual(
        { ...assets[0] },
        {
            brand: 'Dell', branch_model: 'inspiron', specs: 'CPU : AMD\nRAM : 16GB', quantity: 1, warranty_years: 1,
            warranty_from: '2025-01-01', warranty_to: '2025-12-31', name: 'inspiron', asset_tag: 'UNI-001', category: 'Laptop',
            type: 'Equipment', serial_number: '97ZRJ64', purchase_date: '2025-01-01', description: 'Charger + Mouse',
            condition: 'Used', price: 1200.5, price_currency: 'USD', site: 'UNI Building', status: 'inventory',
            use_for: 'Office Work', phone_number: '012 345 678', condition_notes: 'good', lifecycle_years: 10,
            vendor_supplier: 'CC-Computer', vendor_phone: '015 646 581', vendor_telegram: '@cccomputer',
        },
    );
});

test('the import template has the export headers plus Quantity and no rows', async () => {
    const file = await readAssetImportFile(buildAssetRegisterXlsx([], undefined, true));
    assert.equal(file.data[0][0], 'ASSET IDENTIFICATION');
    assert.equal(file.data[1][3], 'Asset Model');
    assert.equal(file.data[1][4], 'Asset Tag');
    assert.equal(file.data[1].at(-1), 'Quantity');
    assert.deepEqual(parseAssetImport(file.data).errors, ['The file contains no asset rows.']);
});

test('importer still reads legacy one-row files, both date formats and catalog status names', () => {
    const { assets, errors } = parseAssetImport([
        ['Asset Model', 'Purchase Date', 'Status', 'Price'],
        ['Laptop A', '05-12-2026', 'Under Repair', '1,200.00'],
        ['Laptop B', '2026-12-05', 'Available', ''],
    ]);
    assert.deepEqual(errors, []);
    assert.deepEqual(assets.map((row) => [row.purchase_date, row.status, row.price]), [
        ['2026-12-05', 'maintenance', 1200],
        ['2026-12-05', 'inventory', 0],
    ]);
});

test('importer rejects assigned assets and existing tags from a re-imported export', async () => {
    const assigned = { ...asset, status: 'active', employee_id: 'e1', employees: { first_name: 'Dara', last_name: 'Sok' } } as unknown as ITAsset;
    const file = await readAssetImportFile(buildAssetRegisterXlsx([assigned]));
    const { errors } = parseAssetImport(file.data, ['UNI-001'], file.date1904);
    assert.ok(errors.some((error) => error.includes('already used')));
    assert.ok(errors.some((error) => error.includes('Import unassigned assets only')));
    assert.ok(errors.some((error) => error.includes('Assigned assets cannot be imported')));
});
