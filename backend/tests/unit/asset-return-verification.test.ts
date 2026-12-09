import { syncAssetAssignment } from '../../modules/it-management/assets/services/asset-assignment-records.js';
import type { audit_logs } from '@prisma/client';
import { assignmentStore } from './support/asset-assignment-store.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { batchAssignmentSchema, batchReturnSchema } from '../../modules/it-management/validators/asset-assignment.validator.js';
import { ItAssetService } from '../../modules/it-management/assets/services/it-asset.service.js';
import { resolveAssetRecord } from '../../modules/it-management/assets/services/asset-record-state.js';

const employeeId = '00000000-0000-4000-8000-000000000010';
const ids = ['00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000012'];
const input = () => ({ employee_id: employeeId, date: '2026-12-05', remark: 'Offboarding',
    assets: ids.map(asset_id => ({ asset_id, expected_assignment_id: null as string | null })) });

test('verification notes are optional, trimmed, per asset and limited to 2000 characters', () => {
    assert.equal(batchReturnSchema.safeParse(input()).success, true);
    const value = input();
    const withNotes = { ...value, assets: value.assets.map(asset => ({ ...asset, return_note: '  Charger returned.\nMinor scratch.  ' })) };
    assert.equal(batchReturnSchema.parse(withNotes).assets[0].return_note, 'Charger returned.\nMinor scratch.');
    withNotes.assets[0].return_note = 'x'.repeat(2001);
    assert.equal(batchReturnSchema.safeParse(withNotes).success, false);
});

test('batch returns store each asset verification separately in its return audit record', async () => {
    const assets = ids.map((id, index) => ({ id, name: `Laptop ${index}`, employee_id: employeeId,
        branch_id: null, status: 'active', asset_status_id: null, deleted_at: null }));
    const assignments = ids.map((id, index) => ({ id: `assignment-${index}`, entity_id: id, action: 'Assigned',
        created_at: new Date('2026-12-01T10:00:00Z'), metadata: { employee_id: employeeId,
            assignment_id: ids[index], assigned_at: '2026-12-01T00:00:00Z', effective_date: '2026-12-01' } }));
    const writes: any[] = [];
    const assignmentRows = assignmentStore(() => assignments);
    const tx = {
        it_asset_assignments: assignmentRows,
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
    for (const source of assignments) await syncAssetAssignment(tx, source as unknown as audit_logs);
    const original = prisma.$transaction;
    // Exercise the actual batch/update/event path without touching a database.
    (prisma as any).$transaction = async (handler: (client: Prisma.TransactionClient) => Promise<unknown>) => handler(tx);
    try {
        await new ItAssetService().returnBatch(employeeId, ids.map((id, index) => ({ asset_id: id,
            expected_assignment_id: id, return_note: index ? 'Bag missing.' : 'Charger and bag returned.' })),
            { date: '2026-12-05', remark: 'Offboarding' }, 'Admin', new Map(ids.map(id => [id, null])));
        assert.equal(writes.length, 2);
        assert.deepEqual(writes.map(row => row.metadata.return_note), ['Charger and bag returned.', 'Bag missing.']);
        assert.ok(writes.every(row => row.action === 'Returned' && row.metadata.remark === 'Offboarding'));
        assert.ok(assets.every(asset => asset.employee_id === null && asset.status === 'inventory'));
        const source = { ...writes[0], metadata: writes[0].metadata };
        const correctionTx = { it_asset_assignments: assignmentStore(), audit_logs: { findMany: async () => [{ id: 'edit', action: 'Record Updated', metadata: { previous_revision: source.id, remark: 'Corrected reason' } }] } } as unknown as Prisma.TransactionClient;
        assert.equal((await resolveAssetRecord(correctionTx, source)).metadata.return_note, 'Charger and bag returned.');
        correctionTx.audit_logs.findMany = (async () => [{ id: 'edit', action: 'Record Updated', metadata: { previous_revision: source.id, return_note: '' } }]) as any;
        assert.equal((await resolveAssetRecord(correctionTx, source)).metadata.return_note, '');
    } finally { prisma.$transaction = original; }
});


test('assignment handover notes persist separately from later return notes', async () => {
    const assignmentInput = {
        employee_id: employeeId,
        assignments: [{ asset_id: ids[0], date: '2026-12-01', remark: 'Issued for work',
            assign_note: '  New laptop. Charger included.  ',
            attachments: [{ name: 'handover.pdf', url: 'https://example.com/handover.pdf' }],
            assign_for: 'Full Day', to_date_never: true, to_date: null }],
    };
    const parsed = batchAssignmentSchema.parse(assignmentInput);
    assert.equal(parsed.assignments[0].assign_note, 'New laptop. Charger included.');
    assert.equal(batchAssignmentSchema.safeParse({ ...assignmentInput, assignments: [
        { ...assignmentInput.assignments[0], assign_note: 'x'.repeat(2001) },
    ] }).success, false);
    const asset: any = { id: ids[0], name: 'Laptop', employee_id: null, branch_id: null,
        status: 'inventory', asset_status_id: null, deleted_at: null };
    const events: any[] = [];
    const assignmentRows = assignmentStore(() => events);
    const tx = {
        it_asset_assignments: assignmentRows,
        it_assets: {
            findFirst: async () => ({ ...asset }),
            updateMany: async ({ data }: any) => { Object.assign(asset, data); return { count: 1 }; },
            findUniqueOrThrow: async () => ({ ...asset }),
        },
        employees: { findFirst: async () => ({ id: employeeId, first_name: 'Dara', last_name: 'Chan', status: 'active', branch_id: null }) },
        system_settings: { findUnique: async () => null, findMany: async () => [] },
        audit_logs: {
            findMany: async ({ where }: any) => where.entity_type === 'it_asset_record' ? [] : events,
            create: async ({ data }: any) => {
                const row = { ...data, id: `event-${events.length}`, created_at: new Date('2026-12-05T10:00:00Z') };
                events.push(row); return row;
            },
        },
    } as unknown as Prisma.TransactionClient;
    const original = prisma.$transaction;
    (prisma as any).$transaction = async (handler: (client: Prisma.TransactionClient) => Promise<unknown>) => handler(tx);
    try {
        const service = new ItAssetService();
        const scopes = new Map([[asset.id, null]]);
        await service.assignBatch(employeeId, parsed.assignments, 'Admin', scopes);
        assert.equal(events[0].metadata.assign_note, 'New laptop. Charger included.');
        assert.equal(events[0].metadata.return_note, undefined);
        await service.returnBatch(employeeId, [{ asset_id: asset.id,
            expected_assignment_id: events[0].metadata.assignment_id,
            return_note: 'Minor scratch. Charger returned.' }],
            { date: '2026-12-05', remark: 'Offboarding', attachments: [{ name: 'return.pdf', url: 'https://example.com/return.pdf' }] }, 'Admin', scopes);
        assert.equal(events[0].metadata.assign_note, 'New laptop. Charger included.');
        assert.equal(events[1].metadata.return_note, 'Minor scratch. Charger returned.');
        assert.equal(events[1].metadata.assign_note, undefined);
        assert.deepEqual(events[0].metadata.attachments, assignmentInput.assignments[0].attachments);
        assert.deepEqual(events[1].metadata.attachments, [{ name: 'return.pdf', url: 'https://example.com/return.pdf' }]);
        assert.equal(asset.employee_id, null);
        assert.equal(asset.status, 'inventory');
        assert.equal(assignmentRows.rows.length, 1);
        assert.equal(assignmentRows.rows[0].assign_note, 'New laptop. Charger included.');
        assert.equal(assignmentRows.rows[0].return_note, 'Minor scratch. Charger returned.');
        assert.equal(assignmentRows.rows[0].assignment_event_id, events[0].id);
        assert.equal(assignmentRows.rows[0].return_event_id, events[1].id);
    } finally { prisma.$transaction = original; }
});

test('legacy metadata resolves to the new note keys and respects explicit clears', async () => {
    const source = { id: 'old-record', metadata: { assignment_verification_notes: 'Old handover', return_verification_notes: 'Old return' } } as any;
    const changes: any[] = [];
    const tx = { it_asset_assignments: assignmentStore(), audit_logs: { findMany: async () => changes } } as unknown as Prisma.TransactionClient;
    const original = await resolveAssetRecord(tx, source);
    assert.equal(original.metadata.assign_note, 'Old handover');
    assert.equal(original.metadata.return_note, 'Old return');
    changes.push({ id: 'new-edit', action: 'Record Updated', metadata: { previous_revision: source.id, assign_note: '' } });
    const edited = await resolveAssetRecord(tx, source);
    assert.equal(edited.metadata.assign_note, '');
    assert.equal(edited.metadata.return_note, 'Old return');
    assert.equal(Object.hasOwn(edited.metadata, 'assignment_verification_notes'), false);
});

test('a stale return cannot close a newer cycle held by the same employee', async () => {
    const rows = assignmentStore(() => [source]);
    const source = { id: ids[0], entity_id: ids[0], action: 'Assigned', created_at: new Date('2026-12-01T00:00:00Z'),
        metadata: { employee_id: employeeId, assignment_id: ids[1], effective_date: '2026-12-01' } };
    let writes = 0;
    const tx = {
        it_asset_assignments: rows,
        it_assets: { findFirst: async () => ({ id: ids[0], name: 'Laptop', status: 'active', employee_id: employeeId, branch_id: null }),
            updateMany: async () => { writes++; return { count: 1 }; } },
        system_settings: { findUnique: async () => null, findMany: async () => [] },
        audit_logs: { findMany: async () => [] },
    } as unknown as Prisma.TransactionClient;
    await syncAssetAssignment(tx, source as unknown as audit_logs);
    const original = prisma.$transaction;
    (prisma as any).$transaction = async (handler: (client: Prisma.TransactionClient) => Promise<unknown>) => handler(tx);
    try {
        await assert.rejects(new ItAssetService().returnBatch(employeeId,
            [{ asset_id: ids[0], expected_assignment_id: ids[0] }], { date: '2026-12-05' }, 'Admin', new Map([[ids[0], null]])), /assignment changed/);
        assert.equal(writes, 0);
        assert.equal(rows.rows[0].returned_at, null);
    } finally { prisma.$transaction = original; }
});

test('a legacy assignment can change asset using its normalized persisted cycle identity', async () => {
    const originalAsset: any = { id: ids[0], name: 'Old Laptop', employee_id: employeeId, branch_id: null,
        status: 'active', asset_status_id: null, deleted_at: null };
    const targetAsset: any = { ...originalAsset, id: ids[1], name: 'New Laptop', employee_id: null, status: 'inventory' };
    const source: any = { id: '00000000-0000-4000-8000-000000000099', entity_id: ids[0], action: 'Assigned',
        created_at: new Date('2026-12-01T00:00:00Z'), metadata: { employee_id: employeeId,
            assignment_id: 'legacy', effective_date: '2026-12-01', assigned_at: '2026-12-01T00:00:00Z' } };
    const events: any[] = [source];
    const rows = assignmentStore(() => events);
    const tx = {
        it_asset_assignments: rows,
        it_assets: {
            findFirst: async ({ where }: any) => ({ ...(where.id === originalAsset.id ? originalAsset : targetAsset) }),
            updateMany: async ({ where, data }: any) => {
                Object.assign(where.id === originalAsset.id ? originalAsset : targetAsset, data); return { count: 1 };
            },
            findUniqueOrThrow: async ({ where }: any) => ({ ...(where.id === originalAsset.id ? originalAsset : targetAsset) }),
        },
        employees: { findFirst: async () => ({ id: employeeId, first_name: 'Dara', last_name: 'Chan', status: 'active', branch_id: null }) },
        system_settings: { findUnique: async () => null, findMany: async () => [] },
        audit_logs: {
            findMany: async ({ where }: any) => events.filter(event => event.entity_id === where.entity_id &&
                (where.entity_type === 'it_asset_record' ? ['Record Updated', 'Record Deleted'].includes(event.action)
                    : ['Assigned', 'Returned'].includes(event.action) && (!where.created_at?.gt || event.created_at > where.created_at.gt))),
            create: async ({ data }: any) => {
                const event = { ...data, id: `00000000-0000-4000-8000-${String(events.length + 100).padStart(12, '0')}`, created_at: new Date('2026-12-05T00:00:00Z') };
                events.push(event); return event;
            },
        },
    } as unknown as Prisma.TransactionClient;
    await syncAssetAssignment(tx, source);
    await new ItAssetService().reviseRecordInTransaction(tx, source, source.id,
        { employee_id: employeeId, asset_id: targetAsset.id, date: '2026-12-05', remark: 'Replacement' }, 'Admin', null);
    assert.equal(originalAsset.employee_id, null);
    assert.equal(originalAsset.status, 'inventory');
    assert.equal(targetAsset.employee_id, employeeId);
    assert.equal(targetAsset.status, 'active');
    assert.equal(rows.rows.length, 2);
    assert.equal(rows.rows[0].assignment_deleted, true);
    assert.equal(rows.rows[1].asset_id, targetAsset.id);
});


test('return attachments reject unsafe URLs and excessive counts, and permit explicit clears', () => {
    const attachment = { name: 'return.pdf', url: 'https://example.com/return.pdf' };
    assert.equal(batchReturnSchema.safeParse({ ...input(), attachments: [attachment] }).success, true);
    assert.equal(batchReturnSchema.safeParse({ ...input(), attachments: [] }).success, true);
    assert.equal(batchReturnSchema.safeParse({ ...input(), attachments: Array(11).fill(attachment) }).success, false);
    assert.equal(batchReturnSchema.safeParse({ ...input(), attachments: [{ ...attachment, url: 'javascript:alert(1)' }] }).success, false);
});

/**
 * General inventory edits should not mutate caller data or emit a handover event.
 */
test('inventory update preserves frozen input and records an ordinary update', async () => {
    const asset: any = { id: ids[0], name: 'Laptop', employee_id: null, branch_id: null,
        status: 'inventory', asset_status_id: null, deleted_at: null };
    const events: any[] = [];
    const tx: any = {
        it_assets: {
            findFirst: async () => ({ ...asset }),
            updateMany: async ({ data }: any) => { Object.assign(asset, data); return { count: 1 }; },
            findUniqueOrThrow: async () => ({ ...asset }),
        },
        system_settings: { findUnique: async () => null, findMany: async () => [] },
        audit_logs: { create: async ({ data }: any) => { events.push(data); return data; } },
    };
    const original = prisma.$transaction;
    prisma.$transaction = (async (handler: any) => handler(tx)) as any;
    try {
        const input = Object.freeze({ name: 'Updated laptop', quantity: 1 });
        const updated = await new ItAssetService().update(asset.id, input, 'Admin', null);
        assert.equal(updated.name, 'Updated laptop');
        assert.deepEqual(input, { name: 'Updated laptop', quantity: 1 });
        assert.equal(events[0].action, 'Updated');
        assert.equal(asset.employee_id, null);
        assert.equal(asset.status, 'inventory');
    } finally { prisma.$transaction = original; }
});
