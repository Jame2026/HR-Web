import assert from 'node:assert/strict';
import test from 'node:test';
import type { audit_logs, Prisma } from '@prisma/client';
import { syncAssetAssignment } from '../../modules/it-management/assets/services/asset-assignment-records.js';
import { resolveAssetRecord } from '../../modules/it-management/assets/services/asset-record-state.js';
import { assignmentStore } from './support/asset-assignment-store.js';

function fixture() {
    const source = { id: '10000000-0000-4000-8000-000000000001', entity_id: 'asset', action: 'Assigned',
        created_at: new Date('2026-12-01T00:00:00Z'), metadata: { employee_id: 'employee',
            assignment_id: '10000000-0000-4000-8000-000000000002', assign_note: 'Working', effective_date: '2026-12-01' } } as unknown as audit_logs;
    const changes: any[] = [];
    const store = assignmentStore();
    const tx = { it_asset_assignments: store, audit_logs: { findMany: async ({ where }: any) => changes.filter(row => row.entity_id === where.entity_id) } } as unknown as Prisma.TransactionClient;
    return { source, changes, store, tx };
}

test('corrections update real columns, and reads use columns over audit snapshots', async () => {
    const f = fixture();
    await syncAssetAssignment(f.tx, f.source);
    assert.equal(f.store.rows[0].assign_note, 'Working');
    f.changes.push({ id: 'edit', entity_id: f.source.id, action: 'Record Updated', metadata: { previous_revision: f.source.id, assign_note: '', effective_date: '2026-12-02' } });
    await syncAssetAssignment(f.tx, f.source);
    assert.equal(f.store.rows[0].assign_note, '');
    assert.equal(f.store.rows[0].assigned_at.toISOString().slice(0, 10), '2026-12-02');
    f.store.rows[0].assign_note = 'Stored condition';
    assert.equal((await resolveAssetRecord(f.tx, f.source)).metadata.assign_note, 'Stored condition');
    f.changes.push({ id: 'delete', entity_id: f.source.id, action: 'Record Deleted', metadata: { previous_revision: 'edit' } });
    await syncAssetAssignment(f.tx, f.source);
    assert.equal(f.store.rows[0].assignment_deleted, true);
});

test('reverting a return reopens its cycle while retaining assignment notes', async () => {
    const f = fixture();
    await syncAssetAssignment(f.tx, f.source);
    const returned = { ...f.source, id: '10000000-0000-4000-8000-000000000003', action: 'Returned', metadata: {
        ...f.source.metadata as object, return_note: 'Scratched', effective_date: '2026-12-05',
    } } as audit_logs;
    await syncAssetAssignment(f.tx, returned);
    assert.equal(f.store.rows.length, 1);
    assert.equal(f.store.rows[0].return_note, 'Scratched');
    f.changes.push({ id: 'revert', entity_id: returned.id, action: 'Record Deleted', metadata: { previous_revision: returned.id, reverted: true } });
    await syncAssetAssignment(f.tx, returned);
    assert.equal(f.store.rows[0].return_event_id, null);
    assert.equal(f.store.rows[0].returned_at, null);
    assert.equal(f.store.rows[0].assign_note, 'Working');
});

test('malformed historical assignment IDs use the source event identity', async () => {
    const f = fixture();
    f.source.metadata = { ...f.source.metadata as object, assignment_id: 'legacy' };
    await syncAssetAssignment(f.tx, f.source);
    assert.equal(f.store.rows[0].id, f.source.id);
    await syncAssetAssignment(f.tx, f.source);
    assert.equal(f.store.rows.length, 1);
});

test('an asset cannot have two open assignments or overwrite a completed return', async () => {
    const f = fixture();
    await syncAssetAssignment(f.tx, f.source);
    const next = { ...f.source, id: '10000000-0000-4000-8000-000000000010', metadata: {
        ...f.source.metadata as object, assignment_id: '10000000-0000-4000-8000-000000000011',
    } } as audit_logs;
    await assert.rejects(syncAssetAssignment(f.tx, next), /already has an open assignment/);
    const returned = { ...f.source, action: 'Returned', id: '10000000-0000-4000-8000-000000000003', metadata: {
        ...f.source.metadata as object, effective_date: '2026-12-05', return_note: 'Received',
    } } as audit_logs;
    await syncAssetAssignment(f.tx, returned);
    await assert.rejects(syncAssetAssignment(f.tx, { ...returned, id: next.id }), /already returned/);
    await syncAssetAssignment(f.tx, next);
    assert.equal(f.store.rows.length, 2);
    assert.ok(f.store.rows[0].returned_at);
    assert.equal(f.store.rows[1].returned_at, null);
});

test('cycle identity and assignment/return date order cannot be changed by another record', async () => {
    const f = fixture();
    await syncAssetAssignment(f.tx, f.source);
    const returned = { ...f.source, action: 'Returned', id: '10000000-0000-4000-8000-000000000003', metadata: {
        ...f.source.metadata as object, effective_date: '2026-12-05',
    } } as audit_logs;
    await assert.rejects(syncAssetAssignment(f.tx, { ...returned, entity_id: 'different-asset' }), /different asset or employee/);
    await assert.rejects(syncAssetAssignment(f.tx, { ...returned, metadata: { ...returned.metadata as object, employee_id: 'other' } }), /different asset or employee/);
    await assert.rejects(syncAssetAssignment(f.tx, { ...returned, metadata: { ...returned.metadata as object, effective_date: '2026-11-30' } }), /before the assignment date/);
    await syncAssetAssignment(f.tx, returned);
    f.changes.push({ id: 'late-edit', entity_id: f.source.id, action: 'Record Updated', metadata: {
        previous_revision: f.source.id, effective_date: '2026-12-06',
    } });
    await assert.rejects(syncAssetAssignment(f.tx, f.source), /before the assignment date/);
});

test('display deletion retains a completed handover, and reopening cannot collide with a later assignment', async () => {
    const f = fixture();
    await syncAssetAssignment(f.tx, f.source);
    const returned = { ...f.source, action: 'Returned', id: '10000000-0000-4000-8000-000000000003', metadata: {
        ...f.source.metadata as object, effective_date: '2026-12-05',
    } } as audit_logs;
    await syncAssetAssignment(f.tx, returned);
    f.changes.push({ id: 'hide', entity_id: returned.id, action: 'Record Deleted', metadata: { previous_revision: returned.id } });
    await syncAssetAssignment(f.tx, returned);
    assert.equal(f.store.rows[0].return_deleted, true);
    assert.equal(f.store.rows[0].returned_at.toISOString().slice(0, 10), '2026-12-05');
    await syncAssetAssignment(f.tx, { ...f.source, id: '10000000-0000-4000-8000-000000000010', metadata: {
        ...f.source.metadata as object, assignment_id: '10000000-0000-4000-8000-000000000011', effective_date: '2026-12-06',
    } } as audit_logs);
    f.changes[0].metadata.reverted = true;
    await assert.rejects(syncAssetAssignment(f.tx, returned), /another assignment is open/);
});
