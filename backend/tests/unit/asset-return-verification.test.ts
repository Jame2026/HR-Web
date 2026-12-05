import assert from 'node:assert/strict';
import test from 'node:test';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { batchReturnSchema } from '../../modules/it-management/validators/asset-assignment.validator.js';
import { ItAssetService } from '../../modules/it-management/assets/services/it-asset.service.js';
import { resolveAssetRecord } from '../../modules/it-management/assets/services/asset-record-state.js';

const employeeId = '00000000-0000-4000-8000-000000000010';
const ids = ['00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000012'];
const input = () => ({ employee_id: employeeId, date: '2026-12-05', remark: 'Offboarding',
    assets: ids.map(asset_id => ({ asset_id, expected_assignment_id: null as string | null })) });

test('verification notes are optional, trimmed, per asset and limited to 2000 characters', () => {
    assert.equal(batchReturnSchema.safeParse(input()).success, true);
    const value = input();
    const withNotes = { ...value, assets: value.assets.map(asset => ({ ...asset, return_verification_notes: '  Charger returned.\nMinor scratch.  ' })) };
    assert.equal(batchReturnSchema.parse(withNotes).assets[0].return_verification_notes, 'Charger returned.\nMinor scratch.');
    withNotes.assets[0].return_verification_notes = 'x'.repeat(2001);
    assert.equal(batchReturnSchema.safeParse(withNotes).success, false);
});

test('batch returns store each asset verification separately in its return audit record', async () => {
    const assets = ids.map((id, index) => ({ id, name: `Laptop ${index}`, employee_id: employeeId,
        branch_id: null, status: 'active', asset_status_id: null, deleted_at: null }));
    const assignments = ids.map((id, index) => ({ id: `assignment-${index}`, entity_id: id, action: 'Assigned',
        created_at: new Date('2026-12-01T10:00:00Z'), metadata: { employee_id: employeeId,
            assignment_id: ids[index], assigned_at: '2026-12-01T00:00:00Z', effective_date: '2026-12-01' } }));
    const writes: any[] = [];
    const tx = {
        it_assets: {
            findFirst: async ({ where }: any) => ({ ...assets.find(asset => asset.id === where.id)! }),
            updateMany: async ({ where, data }: any) => {
                const asset = assets.find(asset => asset.id === where.id)!;
                assert.equal(asset.employee_id, where.employee_id);
                Object.assign(asset, data);
                return { count: 1 };
            },
            findUniqueOrThrow: async ({ where }: any) => ({ ...assets.find(asset => asset.id === where.id)! }),
        },
        employees: { findFirst: async () => ({ id: employeeId, first_name: 'Dara', last_name: 'Chan', branch_id: null }) },
        system_settings: { findUnique: async () => null, findMany: async () => [] },
        audit_logs: {
            findMany: async ({ where }: any) => where.entity_type === 'it_asset_record' ? [] : assignments.filter(event => event.entity_id === where.entity_id),
            create: async ({ data }: any) => { const row = { ...data, id: `return-${writes.length}` }; writes.push(row); return row; },
        },
    } as unknown as Prisma.TransactionClient;
    const original = prisma.$transaction;
    // Exercise the actual batch/update/event path without touching a database.
    (prisma as any).$transaction = async (handler: (client: Prisma.TransactionClient) => Promise<unknown>) => handler(tx);
    try {
        await new ItAssetService().returnBatch(employeeId, ids.map((id, index) => ({ asset_id: id,
            expected_assignment_id: id, return_verification_notes: index ? 'Bag missing.' : 'Charger and bag returned.' })),
            { date: '2026-12-05', remark: 'Offboarding' }, 'Admin', new Map(ids.map(id => [id, null])));
        assert.equal(writes.length, 2);
        assert.deepEqual(writes.map(row => row.metadata.return_verification_notes), ['Charger and bag returned.', 'Bag missing.']);
        assert.ok(writes.every(row => row.action === 'Returned' && row.metadata.remark === 'Offboarding'));
        assert.ok(assets.every(asset => asset.employee_id === null && asset.status === 'inventory'));
        const source = { ...writes[0], metadata: writes[0].metadata };
        const correctionTx = { audit_logs: { findMany: async () => [{ id: 'edit', action: 'Record Updated', metadata: { previous_revision: source.id, remark: 'Corrected reason' } }] } } as unknown as Prisma.TransactionClient;
        assert.equal((await resolveAssetRecord(correctionTx, source)).metadata.return_verification_notes, 'Charger and bag returned.');
        correctionTx.audit_logs.findMany = (async () => [{ id: 'edit', action: 'Record Updated', metadata: { previous_revision: source.id, return_verification_notes: '' } }]) as any;
        assert.equal((await resolveAssetRecord(correctionTx, source)).metadata.return_verification_notes, '');
    } finally { prisma.$transaction = original; }
});
