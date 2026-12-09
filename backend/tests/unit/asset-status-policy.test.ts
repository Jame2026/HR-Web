import assert from 'node:assert/strict';
import test from 'node:test';
import type { Prisma } from '@prisma/client';
import { resolveAssetStatus, SYSTEM_ASSET_STATUS_IDS } from '../../modules/it-management/assets/services/asset-status-policy.js';

const custom = { id: '00000000-0000-4000-8000-000000000099', system_state: 'maintenance', is_active: true };
const tx = (definition: typeof custom | null) => ({
    $queryRaw: async () => [],
    it_asset_statuses: { findUnique: async () => definition },
}) as unknown as Prisma.TransactionClient;

test('custom status preserves its lifecycle state and a workflow transition resets the definition', async () => {
    const selected = await resolveAssetStatus(tx(custom), { status: 'maintenance', asset_status_id: custom.id });
    assert.equal(selected.status, 'maintenance');
    assert.equal(selected.asset_status_id, custom.id);
    const transitioned = await resolveAssetStatus(tx(custom), { status: 'inventory' }, { status: 'maintenance', asset_status_id: custom.id });
    assert.equal(transitioned.asset_status_id, SYSTEM_ASSET_STATUS_IDS.inventory);
    const assigned = await resolveAssetStatus(tx(custom), { status: 'active' }, { status: 'inventory', asset_status_id: custom.id });
    assert.equal(assigned.asset_status_id, SYSTEM_ASSET_STATUS_IDS.active);
});
test('inactive status cannot be newly selected but remains valid on its existing assets', async () => {
    const inactive = { ...custom, is_active: false };
    await assert.rejects(resolveAssetStatus(tx(inactive), { status: 'maintenance', asset_status_id: custom.id }), /inactive/);
    const retained = await resolveAssetStatus(tx(inactive), { name: 'Updated model' }, { status: 'maintenance', asset_status_id: custom.id });
    assert.equal(retained.asset_status_id, custom.id);
});
test('missing and mismatched definitions are rejected', async () => {
    await assert.rejects(resolveAssetStatus(tx(null), { status: 'maintenance', asset_status_id: custom.id }), /does not match/);
    await assert.rejects(resolveAssetStatus(tx(custom), { status: 'inventory', asset_status_id: custom.id }), /does not match/);
});
