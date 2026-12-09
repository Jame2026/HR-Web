import assert from 'node:assert/strict';
import test from 'node:test';
import type { Prisma, audit_logs } from '@prisma/client';
import { AssetTransferService } from '../../modules/it-management/assets/services/asset-transfer.service.js';
import { assetTransferEditSchema } from '../../modules/it-management/validators/it-asset.validator.js';

function fixture() {
    const source = { id: '00000000-0000-4000-8000-000000000001', action: 'Status Change', entity_id: 'asset',
        created_at: new Date('2026-12-05T01:00:00Z'), metadata: { status_type_id: 'relocate', status_type: 'Relocate',
            from_branch_id: 'original', from_site: 'Original Site', to_branch_id: 'bu', to_site: 'Office', asset_name: 'Laptop' } } as unknown as audit_logs;
    const asset: any = { id: 'asset', name: 'Laptop', employee_id: 'employee', branch_id: 'bu', site: 'Office',
        status: 'active', asset_status_id: null, asset_tag: 'LAP-1', serial_number: 'serial' };
    const events: any[] = [];
    const changes: any[] = [];
    let later: any = null;
    let conflict = false;
    const tx = {
        system_settings: { findUnique: async () => null, findMany: async () => [] },
        branches: { findFirst: async () => ({ id: 'bu', name: 'Business Unit' }) },
        work_locations: { findFirst: async () => ({ name: 'New Office' }) },
        it_assets: {
            findFirst: async ({ where }: any) => where.id?.not ? null : { ...asset },
            updateMany: async ({ data }: any) => { if (conflict) return { count: 0 }; changes.push(data); Object.assign(asset, data); return { count: 1 }; },
            findUniqueOrThrow: async () => asset,
        },
        audit_logs: { findFirst: async () => later, findMany: async () => events,
            create: async ({ data }: any) => { const row = { ...data, id: '00000000-0000-4000-8000-000000000002' }; events.push(row); return row; } },
    } as unknown as Prisma.TransactionClient;
    const input = { expected_revision: source.id, type_id: 'relocate', effective_date: '2026-12-05', branch_id: 'bu', site: 'Office',
        remark: 'Corrected', attachments: [{ name: 'Receipt.pdf', url: 'https://storage.example.com/receipt.pdf' }] };
    return { source, asset, events, changes, tx, input, setLater: () => { later = { id: 'newer' }; }, setConflict: () => { conflict = true; } };
}

test('transfer correction appends an audit revision and preserves source and custody', async () => {
    const f = fixture();
    await new AssetTransferService().updateInTransaction(f.tx, f.source, f.input, 'Manager');
    assert.equal(f.changes.length, 0);
    assert.equal(f.source.metadata?.remark, undefined);
    assert.equal(f.events[0].action, 'Record Updated');
    assert.equal(f.events[0].metadata.previous_revision, f.source.id);
    assert.deepEqual(f.events[0].metadata.attachments, f.input.attachments);
    await assert.rejects(new AssetTransferService().updateInTransaction(f.tx, f.source, f.input, 'Manager'), /Transfer changed/);
});

test('latest destination correction moves the asset without changing holder or assignment', async () => {
    const f = fixture();
    await new AssetTransferService().updateInTransaction(f.tx, f.source, { ...f.input, site: 'New Office' }, 'Manager');
    assert.equal(f.asset.site, 'New Office');
    assert.equal(f.asset.employee_id, 'employee');
    assert.equal(f.asset.status, 'active');
    assert.equal(f.events[0].metadata.to_site, 'New Office');
    assert.equal(f.events[0].metadata.from_site, undefined);
});

test('older transfer destinations and concurrent asset changes cannot be overwritten', async () => {
    const f = fixture(); f.setLater();
    const service = new AssetTransferService();
    await assert.rejects(service.updateInTransaction(f.tx, f.source, { ...f.input, site: 'New Office' }, 'Manager'), /latest transfer/);
    assert.equal(f.changes.length, 0);
    await service.updateInTransaction(f.tx, f.source, f.input, 'Manager');
    const concurrent = fixture(); concurrent.setConflict();
    await assert.rejects(service.updateInTransaction(concurrent.tx, concurrent.source,
        { ...concurrent.input, site: 'New Office' }, 'Manager'), /Asset changed/);
    assert.equal(concurrent.events.length, 0);
});

test('deleted transfers cannot be edited and edit requests require a revision', async () => {
    const f = fixture();
    f.events.push({ id: 'deleted', action: 'Record Deleted', metadata: { previous_revision: f.source.id } });
    await assert.rejects(new AssetTransferService().updateInTransaction(f.tx, f.source, f.input, 'Manager'), /Transfer changed/);
    const valid = { ...f.input, branch_id: f.source.id };
    assert.equal(assetTransferEditSchema.safeParse(valid).success, true);
    assert.equal(assetTransferEditSchema.safeParse({ ...valid, expected_revision: undefined }).success, false);
});

test('destination corrections reject unknown sites and duplicate asset identifiers', async () => {
    const f = fixture();
    f.tx.work_locations.findFirst = (async () => null) as any;
    await assert.rejects(new AssetTransferService().updateInTransaction(f.tx, f.source,
        { ...f.input, site: 'Unknown' }, 'Manager'), /site in the selected/);
    assert.equal(f.changes.length, 0);
    const duplicate = fixture();
    duplicate.tx.it_assets.findFirst = (async ({ where }: any) => where.id?.not ? { id: 'other' } : duplicate.asset) as any;
    await assert.rejects(new AssetTransferService().updateInTransaction(duplicate.tx, duplicate.source,
        { ...duplicate.input, branch_id: 'another-bu', site: 'New Office' }, 'Manager'), /already exists/);
    assert.equal(duplicate.events.length, 0);
});

test('future-dated corrections apply immediately without a transfer queue', async () => {
    const f = fixture();
    await new AssetTransferService().updateInTransaction(f.tx, f.source,
        { ...f.input, effective_date: '2099-01-01', site: 'New Office' }, 'Manager');
    assert.equal(f.asset.branch_id, 'bu');
    assert.equal(f.asset.site, 'New Office');
    assert.equal(f.asset.employee_id, 'employee');
    assert.equal(f.events[0].metadata.transfer_state, 'applied');
});


/**
 * An inactive type may be retained on a correction but cannot be selected as a new type.
 */
test('corrections retain inactive historical types and reject selecting another inactive type', async () => {
    const f = fixture();
    f.tx.system_settings.findUnique = (async () => ({ key: 'it_asset_status_types', value: JSON.stringify({
        statusTypes: [{ id: 'relocate', name: 'Relocate', status: 'Inactive' },
            { id: 'old-type', name: 'Old type', status: 'Inactive' }],
    }) })) as any;
    await assert.rejects(new AssetTransferService().updateInTransaction(f.tx, f.source,
        { ...f.input, type_id: 'old-type' }, 'Manager'), /active change status type/);
    assert.equal(f.events.length, 0);
    await new AssetTransferService().updateInTransaction(f.tx, f.source, f.input, 'Manager');
    assert.equal(f.events[0].metadata.status_type_id, 'relocate');
});

/**
 * A correction cannot silently return an asset to the original transfer location.
 */
test('destination correction rejects the original location before changing inventory', async () => {
    const f = fixture();
    await assert.rejects(new AssetTransferService().updateInTransaction(f.tx, f.source,
        { ...f.input, branch_id: 'original', site: 'Original Site' }, 'Manager'), /differ from its original location/);
    assert.equal(f.changes.length, 0);
    assert.equal(f.events.length, 0);
});
