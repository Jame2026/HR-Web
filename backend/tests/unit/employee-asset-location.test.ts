import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../../config/database.js';
import { itAssetService } from '../../modules/it-management/assets/services/it-asset.service.js';
import { listEmployeeAssets } from '../../modules/employees/services/employee-assets.service.js';

test('employee returned assets show current BU and site without changing return history', async () => {
    const original = { mine: itAssetService.listMine, returns: itAssetService.listMyReturns,
        assets: prisma.it_assets.findMany, branches: prisma.branches.findMany, events: prisma.audit_logs.findMany };
    const returned = { id: 'return', asset_id: 'asset', branch_id: 'old-bu', site: 'Old Site',
        return_record: { assigned_at: '2026-12-01', returned_at: '2026-12-05', remark: 'Returned',
            assign_note: 'Good at handover', return_note: 'Small scratch',
            assigned_branch_name: 'Assigned BU', assigned_site: 'Assigned Site' } };
    itAssetService.listMine = (async () => []) as any;
    itAssetService.listMyReturns = (async () => [returned]) as any;
    prisma.it_assets.findMany = (async () => [{ id: 'asset', branch_id: 'new-bu', site: 'New Site',
        status: 'inventory', deleted_at: null, branches: { id: 'new-bu', name: 'New BU' } }]) as any;
    prisma.audit_logs.findMany = (async () => []) as any;
    prisma.branches.findMany = (async () => [{ id: 'old-bu', name: 'Old BU' }]) as any;
    try {
        for (const allowed of [true, false]) {
            const [record] = await listEmployeeAssets('employee', id => allowed && id === 'new-bu');
            assert.equal(record.branches?.name, 'New BU');
            assert.equal(record.site, 'New Site');
            assert.equal(record.return_record.assigned_branch_name, 'Assigned BU');
            assert.equal(record.return_record.assigned_site, 'Assigned Site');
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
        prisma.audit_logs.findMany = original.events;
    }
});

test('employee assigned and returned rows both use the source of a future transfer', async () => {
    const original = { mine: itAssetService.listMine, returns: itAssetService.listMyReturns,
        assets: prisma.it_assets.findMany, branches: prisma.branches.findMany, events: prisma.audit_logs.findMany };
    const asset = { id: 'asset', name: 'Laptop', branch_id: 'new-bu', employee_id: 'employee', site: 'New Site',
        status: 'active', deleted_at: null, branches: { name: 'New BU' } };
    const transfer = { id: 'transfer', entity_id: 'asset', action: 'Status Change', created_at: new Date(),
        metadata: { status_type: 'Transfer', effective_date: '9999-12-31', from_branch_name: 'Old BU',
            from_site: 'Old Site', to_branch_name: 'New BU', to_site: 'New Site' } };
    itAssetService.listMine = (async () => [asset]) as any;
    itAssetService.listMyReturns = (async () => [{ id: 'return', asset_id: 'asset', branch_id: 'old-bu',
        return_record: { returned_at: '2026-12-05', remark: 'Returned' } }]) as any;
    prisma.it_assets.findMany = (async () => [asset]) as any;
    prisma.branches.findMany = (async () => []) as any;
    prisma.audit_logs.findMany = (async ({ where }: any) => where.entity_type === 'it_asset_record' ? [] : [transfer]) as any;
    try {
        const records = await listEmployeeAssets('employee', id => id === 'new-bu');
        assert.equal(records.length, 2);
        for (const record of records) {
            assert.equal(record.branches?.name, 'Old BU');
            assert.equal(record.site, 'Old Site');
            assert.equal(record.management, true);
        }
        assert.equal(asset.branches.name, 'New BU');
        assert.equal(asset.site, 'New Site');
    } finally {
        itAssetService.listMine = original.mine;
        itAssetService.listMyReturns = original.returns;
        prisma.it_assets.findMany = original.assets;
        prisma.branches.findMany = original.branches;
        prisma.audit_logs.findMany = original.events;
    }
});
