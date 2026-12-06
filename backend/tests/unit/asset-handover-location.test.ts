import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../../config/database.js';
import { ItAssetService } from '../../modules/it-management/assets/services/it-asset.service.js';

test('assigned and returned details keep the original handover location after transfer', async () => {
    const original = { assets: prisma.it_assets.findMany, events: prisma.audit_logs.findMany,
        source: prisma.audit_logs.findFirst, assignment: prisma.it_asset_assignments.findFirst };
    const handover = { id: 'assign', entity_id: 'asset', action: 'Assigned', actor_name: 'Admin',
        created_at: new Date('2026-12-01'), metadata: { employee_id: 'employee', assignment_id: 'cycle',
            asset_branch_name: 'OPS Solutions', site: 'OPS Site', assigned_at: '2026-12-01' } };
    const returned = { id: 'return', entity_id: 'asset', action: 'Returned', actor_name: 'Admin',
        created_at: new Date('2026-12-05'), metadata: { employee_id: 'employee', assignment_id: 'cycle',
            asset_branch_name: 'Another return BU', site: 'Another return site' } };
    let isReturned = false;
    let sourceExists = true;
    prisma.it_assets.findMany = (async () => [{ id: 'asset', name: 'Laptop', branches: { name: 'PINEX PRO' }, site: 'Pinex Pro' }]) as any;
    prisma.audit_logs.findMany = (async ({ where }: any) => where.entity_type === 'it_asset_record' ? [] : isReturned ? [returned] : [handover]) as any;
    prisma.audit_logs.findFirst = (async () => sourceExists ? handover : null) as any;
    prisma.it_asset_assignments.findFirst = (async () => null) as any;
    try {
        const service = new ItAssetService();
        const [assigned] = await service.listMine('employee');
        assert.equal(assigned.branches?.name, 'PINEX PRO');
        assert.equal(assigned.site, 'Pinex Pro');
        assert.equal(assigned.assignment?.assigned_branch_name, 'OPS Solutions');
        assert.equal(assigned.assignment?.assigned_site, 'OPS Site');
        isReturned = true;
        const [record] = await service.listMyReturns('employee');
        assert.equal(record.return_record.assigned_branch_name, 'OPS Solutions');
        assert.equal(record.return_record.assigned_site, 'OPS Site');
        sourceExists = false;
        const [legacy] = await service.listMyReturns('employee');
        assert.equal(legacy.return_record.assigned_branch_name, null);
        assert.equal(legacy.return_record.assigned_site, null);
    } finally {
        prisma.it_assets.findMany = original.assets;
        prisma.audit_logs.findMany = original.events;
        prisma.audit_logs.findFirst = original.source;
        prisma.it_asset_assignments.findFirst = original.assignment;
    }
});
