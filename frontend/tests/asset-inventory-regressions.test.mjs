import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SourceTextModule, SyntheticModule } from 'node:vm';
import ts from 'typescript';

const root = fileURLToPath(new URL('../src/', import.meta.url));
async function loadTs(path, mocks = {}) {
    const cache = new Map();
    const create = (filename) => {
        if (cache.has(filename)) return cache.get(filename);
        const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
            compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
        });
        const module = new SourceTextModule(outputText, {
            identifier: filename,
            importModuleDynamically: async (specifier) => {
                const mocked = mocks[specifier];
                if (!mocked) throw new Error(`Unexpected dynamic import: ${specifier}`);
                const dependency = new SyntheticModule(Object.keys(mocked), function () {
                    for (const [key, value] of Object.entries(mocked)) this.setExport(key, value);
                });
                await dependency.link(() => {});
                await dependency.evaluate();
                return dependency;
            },
        });
        cache.set(filename, module);
        return module;
    };
    const module = create(resolve(root, path));
    await module.link((specifier, referrer) => create(resolve(dirname(referrer.identifier), `${specifier}.ts`)));
    await module.evaluate();
    return module.namespace;
}
const feature = 'features/it-assets-tools/it/';
const filters = await loadTs(`${feature}inventoryFilters.ts`);
const importer = await loadTs(`${feature}importAssets.ts`);
const metrics = await loadTs(`${feature}components/categories/tab/categoryMetrics.ts`);
const all = { search: '', type: 'all', status: 'all', condition: 'all', branch: 'all', range: filters.ALL_ASSET_DATES };
const assets = [
    {
        id: 'a',
        name: 'Laptop',
        type: 'Laptop',
        category: 'Custom laptops',
        condition: 'New',
        branch_id: 'north',
        status: 'inventory',
        employee_id: null,
        purchase_date: '2026-11-26',
    },
    {
        id: 'b',
        name: 'Old laptop',
        type: 'Laptop',
        condition: 'Good',
        branch_id: 'north',
        status: 'retired',
        employee_id: null,
        purchase_date: '2025-12-31',
    },
    { id: 'c', name: 'No date', type: null, status: 'maintenance', employee_id: null, purchase_date: null },
];

test('purchase date ranges filter inclusively and exclude unknown dates only when a range is selected', () => {
    const now = new Date(2026, 10, 26, 12);
    assert.deepEqual(
        filters.filterInventory(assets, all).map((row) => row.id),
        ['a', 'b', 'c'],
    );
    for (const range of ['Last 30 Days', 'Last 90 Days', '01/01/2026 - 31/12/2026']) {
        assert.deepEqual(
            filters.filterInventory(assets, { ...all, range }, now).map((row) => row.id),
            ['a'],
        );
    }
    const boundary = [
        { ...assets[0], id: 'start', purchase_date: '2026-10-28' },
        { ...assets[0], id: 'before', purchase_date: '2026-10-27' },
        { ...assets[0], id: 'future', purchase_date: '2026-11-27' },
    ];
    assert.deepEqual(
        filters.filterInventory(boundary, { ...all, range: 'Last 30 Days' }, now).map((row) => row.id),
        ['start'],
    );
    assert.ok(filters.assetDateRanges(new Date(2028, 0, 1)).includes('01/01/2028 - 31/12/2028'));
});

test('condition, category, status and branch filters produce the same visible selection for export and deletion', () => {
    const visible = filters.filterInventory(assets, {
        ...all,
        condition: 'New',
        type: 'Custom laptops',
        branch: 'north',
        status: 'inventory',
    });
    assert.deepEqual(
        visible.map((row) => row.id),
        ['a'],
    );
    assert.deepEqual(
        filters.selectedVisibleAssets(visible, ['a', 'b', 'deleted']).map((row) => row.id),
        ['a'],
    );
    assert.deepEqual(filters.selectedVisibleAssets(visible, ['b']), []);
});

test('retired and unknown-status equipment never counts as available', () => {
    const result = metrics.categoryMetrics([
        ...assets,
        { id: 'd', status: 'active', employee_id: 'employee' },
        { id: 'e', status: 'unknown', employee_id: null },
    ]);
    assert.deepEqual(result, { total: 5, assigned: 1, issue: 1, available: 1 });
});

test('import normalizes export headers and accepts ISO and Excel dates, optional fields, and nullable tags', () => {
    const parsed = importer.parseAssetImport([
        ['Asset Name', 'Asset Tag', 'Purchase Date', 'Price', 'Status', 'Serial Number'],
        [' Laptop ', ' LAP-1 ', '2026-11-26', '42.50', 'INVENTORY', '00123'],
        ['Phone', '', '1', '', '', ''],
    ]);
    assert.deepEqual(parsed.errors, []);
    assert.equal(parsed.assets[0].name, 'Laptop');
    assert.equal(parsed.assets[0].price, 42.5);
    assert.equal(parsed.assets[0].serial_number, '00123');
    assert.equal(parsed.assets[1].purchase_date, '1900-01-01');
    assert.equal(parsed.assets[1].type, 'Other');
    assert.equal(parsed.assets[1].asset_tag, null);
});

test('import reports row errors for duplicate tags, invalid dates, invalid prices, assigned assets and excessive rows', () => {
    const parsed = importer.parseAssetImport(
        [
            ['Name', 'Tag', 'Purchase Date', 'Price', 'Status'],
            ['Laptop', 'exists', '2026-02-30', '-1', 'active'],
            ['Phone', 'EXISTS', '60', '1.234', 'retired'],
        ],
        ['EXISTS'],
    );
    assert.ok(parsed.errors.some((error) => error.startsWith('Row 2:') && error.includes('already used')));
    assert.ok(parsed.errors.some((error) => error.includes('YYYY-MM-DD')));
    assert.ok(parsed.errors.some((error) => error.includes('valid calendar date')));
    assert.ok(parsed.errors.some((error) => error.includes('Price')));
    assert.ok(parsed.errors.some((error) => error.includes('Status')));
    assert.ok(
        importer
            .parseAssetImport([
                ['Name', 'Asset Name'],
                ['a', 'b'],
            ])
            .errors.some((error) => error.includes('unique')),
    );
    assert.ok(
        importer
            .parseAssetImport([['Name'], ...Array.from({ length: 101 }, () => ['Laptop'])])
            .errors.some((error) => error.includes('100')),
    );
    assert.ok(importer.parseAssetImport([['Name']]).errors.some((error) => error.includes('no asset rows')));
    assert.ok(importer.parseAssetImport([['Tag'], ['TAG']]).errors.some((error) => error.includes('Name')));
});

test('real CSV and XLSX readers feed import previews without corrupting quoted text or leading-zero serials', async () => {
    const xlsx = await loadTs('lib/xlsx.ts');
    const csv = new TextEncoder().encode(
        'Name,Serial Number,Description,Purchase Date\r\n"Laptop, blue",00123,"Line 1\nLine 2",2026-11-26\r\n',
    );
    const workbook = await xlsx.read(csv);
    const parsed = importer.parseAssetImport(workbook.Sheets[workbook.SheetNames[0]].data);
    assert.deepEqual(parsed.errors, []);
    assert.equal(parsed.assets[0].name, 'Laptop, blue');
    assert.equal(parsed.assets[0].serial_number, '00123');
    assert.equal(parsed.assets[0].description, 'Line 1\nLine 2');
    const sheet = xlsx.utils.aoa_to_sheet([
        ['Name', 'Serial Number', 'Purchase Date'],
        ['Laptop', '00123', 46352],
    ]);
    const exported = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(exported, sheet, 'Assets');
    const reloaded = await xlsx.read(xlsx.write(exported));
    const imported = importer.parseAssetImport(reloaded.Sheets[reloaded.SheetNames[0]].data);
    assert.deepEqual(imported.errors, []);
    assert.equal(imported.assets[0].serial_number, '00123');
    assert.match(imported.assets[0].purchase_date, /^2026-/);
});

test('Excel export handles nullable types and retains fields needed to import unassigned inventory', async () => {
    let downloaded;
    const xlsx = {
        utils: {
            json_to_sheet: (rows) => rows,
            book_new: () => ({}),
            book_append_sheet: (book, sheet) => {
                book.rows = sheet;
            },
        },
        writeFile: (book) => {
            downloaded = book;
        },
    };
    const exporter = await loadTs(`${feature}exports/exportITAssetsXLSX.ts`, { xlsx });
    const asset = { ...assets[0], type: null, asset_tag: null, price: 45.5, brand: 'Dell', branch_model: 'Precision' };
    assert.equal(await exporter.exportITAssetsXLSX([asset]), true);
    assert.equal(downloaded.rows[0].Type, 'OTHER');
    assert.equal(downloaded.rows[0]['Purchase Date'], '2026-11-26');
    assert.equal(downloaded.rows[0].Category, 'Custom laptops');
    const parsed = importer.parseAssetImport([Object.keys(downloaded.rows[0]), Object.values(downloaded.rows[0])]);
    assert.deepEqual(parsed.errors, []);
    assert.equal(parsed.assets[0].price, 45.5);
    assert.equal(parsed.assets[0].brand, 'Dell');
    assert.equal(parsed.assets[0].branch_model, 'Precision');
    assert.equal(parsed.assets[0].name, 'Precision');
    assert.equal(downloaded.rows[0]['Asset Model'], 'Precision');
    const modelOnly = importer.parseAssetImport([['Asset Model'], ['Precision']]);
    assert.deepEqual(modelOnly.errors, []);
    assert.equal(modelOnly.assets[0].name, 'Precision');
    const legacy = importer.parseAssetImport([['Name', 'Branch Model'], ['Laptop', 'Precision']]);
    assert.deepEqual(legacy.errors, []);
    assert.equal(legacy.assets[0].branch_model, 'Precision');
});

test('category membership prefers exact names and consistently includes legacy prefixes and types', async () => {
    const frontend = await loadTs(`${feature}components/categories/tab/assetCategoryMembership.ts`);
    const backend = await loadTs('../../backend/modules/it-management/assets/services/asset-category-membership.ts');
    const categories = [
        { id: 'laptop_bundle', name: 'Laptop: Mouse, Charger' },
        { id: 'custom', name: 'Laptop Pro' },
    ];
    for (const membership of [frontend, backend]) {
        assert.equal(membership.assetCategoryId({ category: 'Laptop' }, categories), 'laptop_bundle');
        assert.equal(membership.assetCategoryId({ category: null, type: 'Laptop' }, categories), 'laptop_bundle');
        assert.equal(membership.assetCategoryId({ category: 'Laptop Pro' }, categories), 'custom');
    }
});

test('XLSX import follows workbook tab order and honors the 1904 calendar', async () => {
    const { createZip } = await loadTs('lib/xlsx-zip.ts');
    const { readAssetImportFile } = await loadTs(`${feature}readAssetImportFile.ts`);
    const encode = (value) => new TextEncoder().encode(value);
    const sheet = (name) =>
        `<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c><c r="B1" t="inlineStr"><is><t>Purchase Date</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>${name}</t></is></c><c r="B2" t="n"><v>0</v></c></row></sheetData></worksheet>`;
    const bytes = createZip([
        { path: 'xl/worksheets/sheet1.xml', data: encode(sheet('Old asset')) },
        { path: 'xl/worksheets/sheet2.xml', data: encode(sheet('Current asset')) },
        {
            path: 'xl/workbook.xml',
            data: encode(
                '<workbook><workbookPr date1904="1"/><sheets><sheet name="Current &amp; New" r:id="r2"/><sheet name="Old" r:id="r1"/></sheets></workbook>',
            ),
        },
        {
            path: 'xl/_rels/workbook.xml.rels',
            data: encode(
                '<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Target="/xl/worksheets/sheet2.xml"/></Relationships>',
            ),
        },
    ]);
    const book = await readAssetImportFile(bytes);
    const parsed = importer.parseAssetImport(book.data, [], book.date1904);
    assert.deepEqual(parsed.errors, []);
    assert.equal(parsed.assets[0].name, 'Current asset');
    assert.equal(parsed.assets[0].purchase_date, '1904-01-01');
});

test('import preview enforces quantity and serial/warranty/tag settings from the selected category', () => {
    const categories = [
        {
            id: 'c',
            name: 'Equipment',
            trackingBadges: [],
            keywords: [],
            subType: 'Hardware',
            manageQuantity: true,
            trackSerialNumber: false,
            trackWarranty: false,
            trackTagging: false,
        },
    ];
    const bulk = importer.parseAssetImport(
        [
            ['Name', 'Category', 'Quantity'],
            ['Chair', 'Equipment', 3],
        ],
        [],
        false,
        categories,
    );
    assert.deepEqual(bulk.errors, []);
    assert.equal(bulk.assets[0].quantity, 3);
    const disabled = importer.parseAssetImport(
        [
            ['Name', 'Category', 'Serial Number', 'Asset Tag'],
            ['Chair', 'Equipment', 'SER', 'TAG'],
        ],
        [],
        false,
        categories,
    );
    assert.ok(disabled.errors.some((error) => error.includes('Serial tracking is disabled')));
    assert.ok(disabled.errors.some((error) => error.includes('Tag tracking is disabled')));
    const tracking = [{ ...categories[0], trackSerialNumber: true, trackWarranty: true, trackTagging: true }];
    const missing = importer.parseAssetImport(
        [
            ['Name', 'Category'],
            ['Laptop', 'Equipment'],
        ],
        [],
        false,
        tracking,
    );
    assert.ok(missing.errors.some((error) => error.includes('Serial Number is required')));
    assert.ok(missing.errors.some((error) => error.includes('Warranty Year, From and To')));
    const dates = importer.parseAssetImport(
        [
            ['Name', 'Category', 'Serial Number', 'Warranty Year', 'Warranty From', 'Warranty To'],
            ['Laptop', 'Equipment', 'SER', 1, 0, 366],
        ],
        [],
        true,
        tracking,
    );
    assert.deepEqual(dates.errors, []);
    assert.equal(dates.assets[0].warranty_from, '1904-01-01');
    assert.equal(dates.assets[0].warranty_to, '1905-01-01');
});

test('asset approval alerts open Inventory approval view without depending on inventory module permission', async () => {
    const { getNotificationTarget } = await loadTs(
        'features/notifications-announcements/notifications/notificationRoutes.ts',
    );
    const target = getNotificationTarget(
        'system',
        'request-id',
        'Asset request: Finance approval required',
        'BU approved purchase',
    );
    assert.deepEqual(target, { path: '/assets?view=approvals&highlight=request-id', module: 'asset-requests' });
    assert.equal(getNotificationTarget('system', null, 'General notification', 'Ordinary system message'), null);
});

test('inventory shows only outstanding purchases and respects filters without creating stock', async () => {
    const { pendingInventoryPurchases } = await loadTs(`${feature}inventoryRequests.ts`);
    const rows = ['pending_bu', 'pending_finance', 'approved', 'purchased', 'received', 'rejected', 'cancelled'].map(
        (status) => ({
            id: status,
            kind: 'purchase',
            status,
            category_name: 'Laptops',
            reason: 'New office',
            branch_id: 'north',
        }),
    );
    rows.push({ id: 'repair', kind: 'repair', status: 'pending_bu', category_name: 'Laptops', branch_id: 'north' });
    assert.deepEqual(
        pendingInventoryPurchases(rows, all).map((row) => row.id),
        ['pending_bu', 'pending_finance', 'approved', 'purchased'],
    );
    assert.equal(
        pendingInventoryPurchases(rows, { ...all, search: 'office', type: 'Laptops', branch: 'north' }).length,
        4,
    );
    for (const overrides of [
        { search: 'phone' },
        { type: 'Phones' },
        { branch: 'south' },
        { status: 'inventory' },
        { condition: 'New' },
        { range: 'Last 30 Days' },
    ]) {
        assert.deepEqual(pendingInventoryPurchases(rows, { ...all, ...overrides }), []);
    }
    assert.deepEqual(filters.selectedVisibleAssets(assets, ['pending_bu']), []);
});

test('inventory request status follows the latest repair or original received purchase per physical unit', async () => {
    const { inventoryRequestForAsset } = await loadTs(`${feature}inventoryRequests.ts`);
    const received = {
        id: 'purchase',
        kind: 'purchase',
        status: 'received',
        inventory_ids: ['a', 'b'],
        history: [{ at: '2026-11-20T00:00:00Z' }],
    };
    const oldRepair = {
        id: 'old',
        kind: 'repair',
        status: 'completed',
        asset_id: 'a',
        history: [{ at: '2026-11-24T00:00:00Z' }],
    };
    const repair = {
        id: 'repair',
        kind: 'repair',
        status: 'pending_bu',
        asset_id: 'a',
        history: [{ at: '2026-11-26T00:00:00Z' }],
    };
    const rows = [oldRepair, received, repair];
    assert.equal(inventoryRequestForAsset(assets[0], rows).id, 'repair');
    assert.equal(inventoryRequestForAsset(assets[1], rows).id, 'purchase');
    assert.equal(inventoryRequestForAsset(assets[2], rows), undefined);
    assert.equal(rows[0].id, 'old');
});
