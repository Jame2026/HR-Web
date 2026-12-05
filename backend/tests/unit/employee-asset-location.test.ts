import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../../config/database.js';
import { itAssetService } from '../../modules/it-management/assets/services/it-asset.service.js';
import { listEmployeeAssets } from '../../modules/employees/services/employee-assets.service.js';

test('employee returned assets show current BU and site without changing return history', async () => {
    const original = { mine: itAssetService.listMine, returns: itAssetService.listMyReturns,
        assets: prisma.it_assets.findMany, branches: prisma.branches.findMany };
    const returned = { id: 'return', asset_id: 'asset', branch_id: 'old-bu', site: 'Old Site',
        return_record: { assigned_at: '2026-12-01', returned_at: '2026-12-05', remark: 'Returned',
            assign_note: 'Good at handover', return_note: 'Small scratch' } };
    itAssetService.listMine = (async () => []) as any;
    itAssetService.listMyReturns = (async () => [returned]) as any;
    prisma.it_assets.findMany = (async () => [{ id: 'asset', branch_id: 'new-bu', site: 'New Site',
        status: 'inventory', deleted_at: null, branches: { id: 'new-bu', name: 'New BU' } }]) as any;
    prisma.branches.findMany = (async () => [{ id: 'old-bu', name: 'Old BU' }]) as any;
    try {
        for (const allowed of [true, false]) {
            const [record] = await listEmployeeAssets('employee', id => allowed && id === 'new-bu');
            assert.equal(record.branches?.name, 'New BU');
            assert.equal(record.site, 'New Site');
            assert.equal(record.return_record.return_note, 'Small scratch');
            assert.equal(record.return_record.assign_note, 'Good at handover');
            assert.equal(record.management, allowed);
        }
        assert.equal(returned.site, 'Old Site');
    } finally {
        itAssetService.listMine = original.mine;
        itAssetService.listMyReturns = original.returns;
        prisma.it_assets.findMany = original.assets;
        prisma.branches.findMany = original.branches;
    }
});
