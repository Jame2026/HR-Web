import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_ASSET_DATES, assetDateRangeBounds, filterInventory } from '../src/features/it-assets-tools/it/inventoryFilters';
import type { ITAsset } from '../src/features/it-assets-tools/it/types';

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
