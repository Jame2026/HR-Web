import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../../config/database.js';
import { ItAssetService } from '../../modules/it-management/assets/services/it-asset.service.js';

test('returned assets include saved photos and fall back only for older records', async () => {
    const saved = {
        audits: prisma.audit_logs.findMany,
        assets: prisma.it_assets.findMany,
        assignment: prisma.it_asset_assignments.findFirst,
    };
    let photo: Record<string, unknown> = {};
    const event = () => ({ id: 'return', entity_id: 'asset', action: 'Returned', actor_name: 'Admin',
        created_at: new Date('2026-12-05'), metadata: { employee_id: 'employee', ...photo } });
    prisma.audit_logs.findMany = (async ({ where }: any) => where.entity_type === 'it_asset_record' ? [] : [event()]) as any;
    prisma.it_assets.findMany = (async () => [{ id: 'asset', photo_url: 'https://storage.example/current.jpg' }]) as any;
    prisma.it_asset_assignments.findFirst = (async () => null) as any;
    try {
        const service = new ItAssetService();
        assert.equal((await service.listMyReturns('employee'))[0].photo_url, 'https://storage.example/current.jpg');
        photo = { photo_url: 'https://storage.example/original.jpg' };
        assert.equal((await service.listMyReturns('employee'))[0].photo_url, 'https://storage.example/original.jpg');
        photo = { photo_url: null };
        assert.equal((await service.listMyReturns('employee'))[0].photo_url, null);
    } finally {
        prisma.audit_logs.findMany = saved.audits;
        prisma.it_assets.findMany = saved.assets;
        prisma.it_asset_assignments.findFirst = saved.assignment;
    }
});
