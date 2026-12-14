import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAssetHistoryRows } from '../src/features/it-assets-tools/it/components/history/assetHistoryRows';
import type { AssetHistoryEvent, ITAsset } from '../src/features/it-assets-tools/it/types';
const asset: ITAsset = { id: 'asset', name: 'Current laptop', status: 'inventory', branches: { name: 'Current BU' },
    site: 'Current Site', brand: 'Current brand', specs: 'Current specs', description: 'Current accessories', photo_url: 'https://example.com/current.jpg' };
function event(id: string, action: string, metadata: NonNullable<AssetHistoryEvent['metadata']>): AssetHistoryEvent {
    return { id, action, entity_id: 'asset', actor_name: 'Admin', description: null, created_at: '2026-12-05T18:00:00Z', metadata };
}
const attachment = { name: 'handover.pdf', url: 'https://example.com/handover.pdf' };
const assignment = event('assign', 'Assigned', { employee_id: 'employee', assignment_id: 'cycle',
    asset_branch_name: 'Original BU', site: 'Original Site', branch_model: 'Original model', brand: 'Original brand',
    specs: 'Original specs', accessory: 'Original charger', photo_url: 'https://example.com/original.jpg',
    assign_note: 'Good at assignment', attachments: [attachment], assigned_at: '2026-12-05' });

test('history details prefer the saved asset snapshot to current inventory', () => {
    const [row] = buildAssetHistoryRows([assignment], [asset], []);
    assert.equal(row.businessUnit, 'Original BU');
    assert.equal(row.site, 'Original Site');
    assert.equal(row.model, 'Original model');
    assert.equal(row.brand, 'Original brand');
    assert.equal(row.specs, 'Original specs');
    assert.equal(row.accessory, 'Original charger');
    assert.equal(row.photoUrl, 'https://example.com/original.jpg');
    assert.deepEqual(row.attachments, [attachment]);
});

test('saved nulls do not restore current fields and missing legacy fields can fall back', () => {
    const cleared = event('clear', 'Created', { brand: null, specs: null, photo_url: null });
    const [row] = buildAssetHistoryRows([cleared], [asset], []);
    assert.equal(row.brand, '');
    assert.equal(row.specs, '');
    assert.equal(row.photoUrl, '');
    assert.equal(row.businessUnit, 'Current BU');
});

test('returns keep both conditions and distinguish assignment and return attachments', () => {
    const returned = event('return', 'Returned', { employee_id: 'employee', assignment_id: 'cycle', return_note: '', attachments: [] });
    const row = buildAssetHistoryRows([assignment, returned], [asset], [])[1];
    assert.equal(row.assignCondition, 'Good at assignment');
    assert.equal(row.returnCondition, '');
    assert.equal(row.verificationNotes, '');
    assert.deepEqual(row.assignAttachments, [attachment]);
    assert.deepEqual(row.attachments, []);
    const unrelated = { ...assignment, metadata: { ...assignment.metadata, employee_id: 'other' } };
    assert.equal(buildAssetHistoryRows([unrelated, returned], [asset], [])[1].assignCondition, '');
});

test('transfer details show source and destination, including explicit destination clears', () => {
    const transfer = event('transfer', 'Status Change', { status_type: 'Transfer', effective_date: '2026-12-08',
        from_branch_name: 'OPS', from_site: 'OPS Site', to_branch_name: 'PINEX', to_site: 'Pinex Pro' });
    const [row] = buildAssetHistoryRows([transfer], [asset], []);
    assert.equal(row.businessUnit, 'PINEX');
    assert.equal(row.site, 'Pinex Pro');
    assert.equal(row.transferFrom, 'OPS · OPS Site');
    assert.equal(row.transferTo, 'PINEX · Pinex Pro');
    const edit = event('edit', 'Record Updated', { record_id: 'transfer', previous_revision: 'transfer', to_site: null });
    const edited = buildAssetHistoryRows([transfer, edit], [asset], [])[1];
    assert.equal(edited.site, '');
    assert.equal(edited.transferTo, 'PINEX');
});

test('history retains each audit revision, resolves legacy note keys, and rejects unsafe attachment links', () => {
    const edit = event('edit', 'Record Updated', { record_id: 'assign', previous_revision: 'assign', assign_note: '', attachments: [] });
    const rows = buildAssetHistoryRows([assignment, edit], [], []);
    assert.equal(rows[0].assignCondition, 'Good at assignment');
    assert.equal(rows[1].assignCondition, '');
    assert.deepEqual(rows[1].attachments, []);
    const legacy = event('legacy', 'Assigned', { assignment_verification_notes: 'Legacy note', attachments: [{ name: 'bad', url: 'javascript:alert(1)' }] } as any);
    const [row] = buildAssetHistoryRows([legacy], [], []);
    assert.equal(row.assignCondition, 'Legacy note');
    assert.deepEqual(row.attachments, []);
    assert.equal(row.date, '2026-12-06');
});

test('history compares the linked handover and return snapshots without borrowing from inventory', () => {
    const returned = event('return', 'Returned', {
        employee_id: 'employee', assignment_id: 'cycle', return_note: 'Minor wear', specs: null,
    });
    const [, row] = buildAssetHistoryRows([assignment, returned], [asset], []);
    assert.deepEqual(row.comparison.find(([label]) => label === 'Assignment / Return Condition'), [
        'Assignment / Return Condition', 'Good at assignment', 'Minor wear',
    ]);
    assert.deepEqual(row.comparison.find(([label]) => label === 'Specs'), ['Specs', 'Original specs', null]);
    assert.deepEqual(row.comparison.find(([label]) => label === 'Physical Location / Branch'), [
        'Physical Location / Branch', 'Original Site', undefined,
    ]);
});

test('history compares a transfer with its source and a revision with the previous destination', () => {
    const transfer = event('transfer', 'Status Change', { status_type: 'Transfer', from_site: 'OPS', to_site: 'PINEX' });
    const edit = event('edit', 'Record Updated', { record_id: 'transfer', previous_revision: 'transfer', to_site: null });
    const [original, revised] = buildAssetHistoryRows([transfer, edit], [asset], []);
    const site = 'Physical Location / Branch';
    assert.deepEqual(original.comparison.find(([label]) => label === site), [site, 'OPS', 'PINEX']);
    assert.deepEqual(revised.comparison.find(([label]) => label === site), [site, 'PINEX', null]);
});

test('inventory updates use the preceding recorded snapshot in timestamp order', () => {
    const created = { ...event('created', 'Created', { asset_name: 'Laptop', brand: 'Original brand' }), created_at: '2026-12-04T10:00:00Z' };
    const updated = event('updated', 'Updated', { asset_name: 'Laptop', brand: 'New brand' });
    const [row] = buildAssetHistoryRows([updated, created], [asset], []);
    assert.deepEqual(row.comparison.find(([label]) => label === 'Brand'), ['Brand', 'Original brand', 'New brand']);
});

test('history compares employee and remark values from the previous record revision', () => {
    const original = event('assigned', 'Assigned', { employee_name: 'Original employee', to_date_never: true, remark: 'Original remark' });
    const edited = event('edited', 'Record Updated', {
        record_id: 'assigned', previous_revision: 'assigned', employee_name: 'Updated employee',
        to_date_never: false, to_date: '2026-12-15', remark: null,
    });
    const [, row] = buildAssetHistoryRows([original, edited], [], []);
    assert.deepEqual(row.employeeComparison.find(([label]) => label === 'Employee Name'), ['Employee Name', 'Original employee', 'Updated employee']);
    assert.deepEqual(row.employeeComparison.find(([label]) => label === 'Return Due'), ['Return Due', 'No end date', '2026-12-15']);
    assert.deepEqual(row.remarkComparison, ['Remark', 'Original remark', null]);
});
