import { assignmentStore } from './support/asset-assignment-store.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Prisma, audit_logs } from '@prisma/client';
import { ItAssetService } from '../../modules/it-management/assets/services/it-asset.service.js';
import { resolveAssetRecord, isRevertedRecord } from '../../modules/it-management/assets/services/asset-record-state.js';

function setup() {
    const source = { id: 'assignment', action: 'Assigned', entity_id: 'asset', branch_id: 'bu', created_at: new Date('2026-12-01T00:00:00Z'),
        metadata: { employee_id: 'employee', assignment_id: 'cycle', asset_name: 'Laptop' } } as unknown as audit_logs;
    const asset = { id: 'asset', employee_id: 'employee', status: 'active', branch_id: 'bu', deleted_at: null };
    const changes: any[] = [];
    let writes = 0;
    let concurrencyConflict = false;
    let currentSource = source;
    const store = assignmentStore(() => [currentSource]);
    store.rows.push({ id: 'cycle', asset_id: 'asset', employee_id: 'employee', assignment_event_id: source.id,
        assignment_deleted: false, returned_at: null, assigned_at: new Date('2026-12-01T00:00:00Z'), return_event_id: null });
    const tx = {
        it_asset_assignments: store,
        it_assets: {
            findFirst: async () => asset,
            updateMany: async ({ where, data }: any) => {
                assert.equal(where.employee_id, 'employee');
                assert.equal(where.status, 'active');
                if (concurrencyConflict) return { count: 0 };
                writes++;
                Object.assign(asset, data);
                return { count: 1 };
            },
            findUniqueOrThrow: async () => asset,
        },
        audit_logs: {
            findMany: async ({ where }: any) => where.entity_type === 'it_asset_record'
                ? changes.filter((change) => change.entity_id === where.entity_id) : [currentSource],
            create: async ({ data }: any) => {
                const change = { ...data, id: 'deletion' };
                changes.push(change);
                return change;
            },
        },
    } as unknown as Prisma.TransactionClient;
    return { tx, source, asset, changes, writes: () => writes,
        conflict: () => { concurrencyConflict = true; },
        newer: () => { currentSource = { ...source, id: 'newer-assignment' }; store.rows[0].assignment_event_id = currentSource.id; } };
}

test('force deleting a current assignment restores stock and preserves a reverted audit record', async () => {
    const f = setup();
    await new ItAssetService().forceDeleteAssignmentInTransaction(f.tx, f.source, f.source.id, 'admin');
    assert.equal(f.asset.employee_id, null);
    assert.equal(f.asset.status, 'inventory');
    assert.equal(f.changes[0].actor_name, 'admin');
    assert.equal(f.changes[0].metadata.force_deleted, true);
    const state = await resolveAssetRecord(f.tx, f.source);
    assert.equal(state.deleted, true);
    assert.equal(isRevertedRecord(state), true);
});

test('force deletion cannot cancel a newer assignment even for the same employee', async () => {
    const f = setup();
    f.newer();
    await assert.rejects(new ItAssetService().forceDeleteAssignmentInTransaction(f.tx, f.source, f.source.id, 'admin'), /no longer current/);
    assert.equal(f.writes(), 0);
    assert.equal(f.changes.length, 0);
});

test('concurrent custody changes stop force deletion before audit deletion', async () => {
    const f = setup();
    f.conflict();
    await assert.rejects(new ItAssetService().forceDeleteAssignmentInTransaction(f.tx, f.source, f.source.id, 'admin'), /Asset changed/);
    assert.equal(f.changes.length, 0);
});

test('return records cannot be force deleted as assignments', async () => {
    const f = setup();
    await assert.rejects(new ItAssetService().forceDeleteAssignmentInTransaction(f.tx, { ...f.source, action: 'Returned' }, f.source.id, 'admin'), /Only a current assignment/);
    assert.equal(f.writes(), 0);
});
