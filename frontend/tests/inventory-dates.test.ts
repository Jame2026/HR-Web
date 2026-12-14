import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_ASSET_DATES, assetDateRangeBounds, filterInventory } from '../src/features/it-assets-tools/it/inventoryFilters';
import type { ITAsset } from '../src/features/it-assets-tools/it/types';
import { updateInventoryPurchaseDate } from '../src/features/it-assets-tools/it/warrantyDates';

test('a new asset starts its 12-month warranty on the purchase date', () => {
    const blank = { purchase_date: '', warranty_months: '', warranty_years: '', warranty_from: '', warranty_to: '' };
    const initial = updateInventoryPurchaseDate({ ...blank, warranty_months: 12 }, '2026-12-14');
    assert.deepEqual(initial, {
        purchase_date: '2026-12-14',
        warranty_months: 12,
        warranty_years: 1,
        warranty_from: '2026-12-14',
        warranty_to: '2027-12-13',
    });
    const changed = updateInventoryPurchaseDate(initial, '2026-12-12');
    assert.equal(changed.warranty_from, '2026-12-12');
    assert.equal(changed.warranty_to, '2027-12-11');
    assert.deepEqual(updateInventoryPurchaseDate(blank, '2026-12-12'), { ...blank, purchase_date: '2026-12-12' });
});

test('custom purchase date ranges include both endpoints and exclude undated assets', () => {
    const assets = ['2026-12-01', '2026-12-02', '2026-12-10', '2026-12-11', null]
        .map((purchase_date, id) => ({ id: String(id), purchase_date })) as ITAsset[];
    const filters = { search: '', type: 'all', status: 'all', condition: 'all', branch: 'all', range: '02/12/2026 - 10/12/2026' };
    assert.deepEqual(filterInventory(assets, filters).map((asset) => asset.id), ['1', '2']);
    assert.equal(filterInventory(assets, { ...filters, range: ALL_ASSET_DATES }).length, 5);
    assert.deepEqual(filterInventory(assets, { ...filters, range: '02/12/2026 - 02/12/2026' }).map((asset) => asset.id), ['1']);
});

test('dropdown bounds match year and relative filter ranges', () => {
    const now = new Date(2026, 11, 2, 12);
    assert.deepEqual(assetDateRangeBounds('Last 30 Days', now), { from: '2026-11-03', to: '2026-12-02' });
    assert.deepEqual(assetDateRangeBounds('01/01/2026 - 31/12/2026', now), { from: '2026-01-01', to: '2026-12-31' });
    assert.deepEqual(assetDateRangeBounds(ALL_ASSET_DATES, now), { from: '', to: '' });
});

test('register sort orders by model, condition and status label in both directions', async () => {
    const { sortInventory } = await import('../src/features/it-assets-tools/it/inventoryFilters');
    const rows = [
        { id: '1', name: 'b', branch_model: 'Model 10', condition: 'Used', status: 'retired' },
        { id: '2', name: 'a', branch_model: 'Model 2', condition: 'New', status: 'inventory' },
    ] as unknown as Parameters<typeof sortInventory>[0];
    assert.deepEqual(sortInventory(rows, { field: 'name', asc: true }).map((r) => r.id), ['2', '1']);
    assert.deepEqual(sortInventory(rows, { field: 'name', asc: false }).map((r) => r.id), ['1', '2']);
    assert.deepEqual(sortInventory(rows, { field: 'condition', asc: true }).map((r) => r.id), ['2', '1']);
    assert.equal(sortInventory(rows, null), rows);
});
