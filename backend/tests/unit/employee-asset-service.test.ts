import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../../config/database.js';
import { itAssetService } from '../../modules/it-management/assets/services/it-asset.service.js';
import { listAssetCatalog, listEmployeeAssets } from '../../modules/employees/services/employee-assets.service.js';

test('catalog preserves each branch scope and only queries available inventory', async () => {
    const original = prisma.it_assets.findMany;
    const queries: any[] = [];
    prisma.it_assets.findMany = (async (query: any) => { queries.push(query); return []; }) as any;
    try {
        await listAssetCatalog('branch');
        await listAssetCatalog('branch', true);
        await listAssetCatalog(null);
        await listAssetCatalog(null, true);
        const base = { deleted_at: null, employee_id: null, status: 'inventory' };
        assert.deepEqual(queries.map(query => query.where), [
            { ...base, branch_id: 'branch' },
            { ...base, OR: [{ branch_id: 'branch' }, { branch_id: null }] },
            { ...base, branch_id: null },
            base,
        ]);
    } finally {
        prisma.it_assets.findMany = original;
    }
});

test('returns keep repair dates on the newest return, protect financial data, and retain missing asset history', async () => {
    const original = {
        mine: itAssetService.listMine, returns: itAssetService.listMyReturns,
        assets: prisma.it_assets.findMany, branches: prisma.branches.findMany, audits: prisma.audit_logs.findMany,
    };
    const returned = [
        { id: 'latest', asset_id: 'asset', branch_id: 'old', site: 'Old Site', return_record: { returned_at: '2026-12-05' } },
        { id: 'older', asset_id: 'asset', branch_id: 'old', site: 'Old Site', return_record: { returned_at: '2026-12-01' } },
        { id: 'missing', asset_id: 'deleted', branch_id: 'old', site: 'Historical Site', return_record: { returned_at: '2026-11-01' } },
    ];
    itAssetService.listMine = (async () => []) as any;
    itAssetService.listMyReturns = (async () => returned) as any;
    prisma.it_assets.findMany = (async () => [{
        id: 'asset', branch_id: 'current', branches: { id: 'current', name: 'Current BU' }, site: 'Current Site',
        status: 'maintenance', deleted_at: null, vendor_supplier: 'Vendor', price: { toNumber: () => 450 },
        price_currency: 'USD', attachments: [{ name: 'invoice.pdf', url: 'https://example.com/invoice.pdf' }],
    }]) as any;
    prisma.branches.findMany = (async () => [{ id: 'old', name: 'Historical BU' }]) as any;
    prisma.audit_logs.findMany = (async ({ where }: any) => where.action === 'Maintenance' ? [
        { entity_id: null, created_at: new Date('2026-12-07') },
        { entity_id: 'asset', created_at: new Date('2026-12-06') },
        { entity_id: 'asset', created_at: new Date('2026-11-01') },
    ] : []) as any;
    try {
        for (const allowed of [true, false]) {
            const records = await listEmployeeAssets('employee', branchId => allowed && branchId === 'current');
            assert.equal(records[0].repair_started_at, '2026-12-06');
            assert.equal(records[1].repair_started_at, null);
            assert.equal(records[0].management, allowed);
            assert.equal(Object.hasOwn(records[0], 'price'), allowed);
            assert.equal(Object.hasOwn(records[0], 'attachments'), allowed);
            if (allowed) assert.equal(records[0].price, 450);
            assert.equal(records[2].asset_deleted, true);
            assert.equal(records[2].branches?.name, 'Historical BU');
            assert.equal(records[2].site, 'Historical Site');
            assert.equal(records[2].management, false);
            assert.equal(records[2].repair_started_at, null);
        }
    } finally {
        itAssetService.listMine = original.mine;
        itAssetService.listMyReturns = original.returns;
        prisma.it_assets.findMany = original.assets;
        prisma.branches.findMany = original.branches;
        prisma.audit_logs.findMany = original.audits;
    }
});
