import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAssetMovements } from '../src/features/it-assets-tools/it/components/movement/assetMovement';
import { getInventoryAssetsForDisplay } from '../src/features/it-assets-tools/it/components/movement/assetTransferLocation';
import { buildAssignmentRecords, getAssignmentAssetLocation } from '../src/features/it-assets-tools/it/components/assignments/assignmentRecords';
import type { AssetHistoryEvent, ITAsset } from '../src/features/it-assets-tools/it/types';

const asset: ITAsset = { id: 'asset', name: 'Laptop', asset_tag: 'OPS-001', type: 'Equipment',
    employee_id: 'dara', branch_id: 'ops', status: 'active', serial_number: 'serial' };
function event(id: string, action: string, date: string, metadata: AssetHistoryEvent['metadata'] = {}): AssetHistoryEvent {
    return { id, action, entity_id: asset.id, created_at: `${date}T10:00:00Z`, actor_name: 'Admin', description: null, metadata };
}
const registered = event('reg', 'Created', '2026-01-01');
const assigned = event('a1', 'Assigned', '2026-01-02', { employee_id: 'sokha', employee_name: 'Sokha', assignment_id: 'cycle1', effective_date: '2026-01-02' });
const returned = event('r1', 'Returned', '2026-01-10', { employee_id: 'sokha', assignment_id: 'cycle1', effective_date: '2026-01-10' });
const next = event('a2', 'Assigned', '2026-01-11', { employee_id: 'dara', employee_name: 'Dara', assignment_id: 'cycle2', effective_date: '2026-01-11' });
const plan = event('plan', 'Transfer Planned', '2026-01-12', { employee_id: 'vanna', employee_name: 'Vanna', effective_date: '2026-02-01' });

test('registration, returned holder, current holder and pending recipient form one asset journey', () => {
    const row = buildAssetMovements([asset], [plan, next, registered, returned, assigned], [])[0];
    assert.equal(row.registration?.id, 'reg');
    assert.equal(row.cycles.length, 2);
    assert.equal(row.cycles[0].returned?.date, '2026-01-10');
    assert.equal(row.cycles[0].current, false);
    assert.equal(row.cycles[0].assignment.status, 'Returned');
    assert.equal(row.cycles[0].returned?.status, 'Returned');
    assert.equal(row.cycles[1].current, true);
    assert.equal(row.cycles[1].assignment.status, 'Assigned');
    assert.equal(row.pending?.id, 'plan');
});

test('return of the current asset keeps the next recipient pending', () => {
    const row = buildAssetMovements([{ ...asset, employee_id: null, status: 'inventory' }],
        [registered, next, plan, event('r2', 'Returned', '2026-01-15', { employee_id: 'dara', assignment_id: 'cycle2' })], [])[0];
    assert.equal(row.cycles[0].returned?.id, 'r2');
    assert.equal(row.cycles.some((cycle) => cycle.current), false);
    assert.equal(row.pending?.id, 'plan');
});

test('cancellation and actual assignment clear a pending plan', () => {
    for (const action of ['Transfer Cancelled', 'Assigned']) {
        const row = buildAssetMovements([asset], [plan, event('later', action, '2026-02-01')], [])[0];
        assert.equal(row.pending, undefined);
    }
});

test('repeat assignments to the same employee match by cycle ID', () => {
    const row = buildAssetMovements([{ ...asset, employee_id: 'sokha' }], [assigned, returned,
        event('a2', 'Assigned', '2026-01-11', { employee_id: 'sokha', assignment_id: 'cycle2' })], [])[0];
    assert.equal(row.cycles[0].returned?.id, 'r1');
    assert.equal(row.cycles[1].returned, undefined);
    assert.equal(row.cycles[1].current, true);
});

test('record edits and reverted returns are respected', () => {
    const edit = event('edit', 'Record Updated', '2026-01-12', { record_id: 'a1', previous_revision: 'a1', effective_date: '2026-01-03' });
    const revert = event('revert', 'Record Deleted', '2026-01-13', { record_id: 'r1', previous_revision: 'r1', reverted: true });
    const row = buildAssetMovements([{ ...asset, employee_id: 'sokha' }], [assigned, returned, edit, revert], [])[0];
    assert.equal(row.cycles[0].assignment.date, '2026-01-03');
    assert.equal(row.cycles[0].returned, undefined);
    assert.equal(row.cycles[0].current, true);
});

test('legacy current assets have an unknown assignment date rather than an invented date', () => {
    const row = buildAssetMovements([asset], [], [])[0];
    assert.equal(row.registration, undefined);
    assert.equal(row.cycles.length, 1);
    assert.equal(row.cycles[0].current, true);
    assert.equal(row.cycles[0].assignment.date, '');
});

test('missing assignment records preserve standalone returns', () => {
    const row = buildAssetMovements([{ ...asset, employee_id: null, status: 'inventory' }], [returned], [])[0];
    assert.equal(row.cycles.length, 0);
    assert.equal(row.unmatchedReturns[0].id, 'r1');
});

test('return verification notes remain separate from remarks and follow return record corrections', () => {
    const notedReturn = { ...returned, metadata: { ...returned.metadata,
        remark: 'Offboarding', return_note: 'Charger returned.\nMinor scratch.' } };
    const rows = (extra: AssetHistoryEvent[] = []) => buildAssetMovements([asset], [registered, assigned, notedReturn, next, ...extra], [])[0];
    const original = rows().cycles[0];
    assert.equal(original.returned?.verificationNotes, 'Charger returned.\nMinor scratch.');
    assert.equal(original.returned?.remark, 'Offboarding');
    assert.equal(original.assignment.verificationNotes, '');
    const edit = event('note-edit', 'Record Updated', '2026-01-12', {
        record_id: 'r1', previous_revision: 'r1', return_note: '',
    });
    assert.equal(rows([edit]).cycles[0].returned?.verificationNotes, '');
    assert.equal(rows([edit]).cycles[0].returned?.remark, 'Offboarding');
    assert.equal(buildAssetMovements([asset], [registered, assigned, returned, next], [])[0].cycles[0].returned?.verificationNotes, '');
});

test('assignment and return verification remain distinct through edits', () => {
    const handover = { ...assigned, metadata: { ...assigned.metadata, assign_note: 'Charger and bag included.' } };
    const checkedReturn = { ...returned, metadata: { ...returned.metadata, return_note: 'Bag missing.' } };
    const records = (extra: AssetHistoryEvent[] = []) => buildAssetMovements([asset], [handover, checkedReturn, next, ...extra], [])[0].cycles[0];
    assert.equal(records().assignment.verificationNotes, 'Charger and bag included.');
    assert.equal(records().returned?.verificationNotes, 'Bag missing.');
    const edit = event('edit-assignment-notes', 'Record Updated', '2026-01-12', {
        record_id: 'a1', previous_revision: 'a1', assign_note: '',
    });
    assert.equal(records([edit]).assignment.verificationNotes, '');
    assert.equal(records([edit]).returned?.verificationNotes, 'Bag missing.');
});

test('legacy note fields remain readable and new edits can clear or replace them', () => {
    const oldAssignment = { ...assigned, metadata: { ...assigned.metadata, assignment_verification_notes: 'Original handover' } };
    const oldReturn = { ...returned, metadata: { ...returned.metadata, return_verification_notes: 'Original return' } };
    const cycle = (extra: AssetHistoryEvent[] = []) => buildAssetMovements([asset], [oldAssignment, oldReturn, next, ...extra], [])[0].cycles[0];
    assert.equal(cycle().assignment.verificationNotes, 'Original handover');
    assert.equal(cycle().returned?.verificationNotes, 'Original return');
    const cleared = event('clear-new', 'Record Updated', '2026-01-12', {
        record_id: 'a1', previous_revision: 'a1', assign_note: '',
    });
    assert.equal(cycle([cleared]).assignment.verificationNotes, '');
    assert.equal(cycle([cleared]).returned?.verificationNotes, 'Original return');
});

test('management movement details use real assignment columns when supplied', () => {
    const withColumns = { ...assigned, assignment_record: { assign_note: 'Stored in assignment column' } };
    const row = buildAssetMovements([asset], [registered, withColumns, returned, next], [])[0];
    assert.equal(row.cycles[0].assignment.verificationNotes, 'Stored in assignment column');
    withColumns.assignment_record.assign_note = '';
    assert.equal(buildAssetMovements([asset], [registered, withColumns, returned, next], [])[0].cycles[0].assignment.verificationNotes, '');
});

test('movement cycles use persisted assignment IDs and dates while audit snapshots stay unchanged', () => {
    const legacyAssignment = event('legacy-assignment', 'Assigned', '2026-01-02', {
        employee_id: 'sokha', employee_name: 'Sokha', effective_date: '2026-01-02',
    });
    legacyAssignment.assignment_record = { assignment_id: 'persisted-cycle', assigned_at: '2026-01-03T00:00:00Z', effective_date: '2026-01-03', assign_note: 'Charger issued' };
    const legacyReturn = event('legacy-return', 'Returned', '2026-01-10', {
        employee_id: 'sokha', effective_date: '2026-01-10',
    });
    legacyReturn.assignment_record = { assignment_id: 'persisted-cycle', assigned_at: '2026-01-03T00:00:00Z', effective_date: '2026-01-09', return_note: 'Received' };
    const movement = buildAssetMovements([{ ...asset, employee_id: null, status: 'inventory' }], [legacyAssignment, legacyReturn], [])[0];
    assert.equal(movement.cycles.length, 1);
    assert.equal(movement.cycles[0].assignment.assignmentId, 'persisted-cycle');
    assert.equal(movement.cycles[0].assignment.date, '2026-01-03');
    assert.equal(movement.cycles[0].assignment.status, 'Returned');
    assert.equal(movement.cycles[0].returned?.date, '2026-01-09');
    assert.equal(movement.cycles[0].returned?.assignedDate, '2026-01-03');
    assert.equal(movement.cycles[0].returned?.verificationNotes, 'Received');
    assert.equal(legacyAssignment.metadata?.effective_date, '2026-01-02');
});

test('returned details retain the condition from the same assignment cycle', () => {
    const handover = { ...assigned, metadata: { ...assigned.metadata, assign_note: 'Working with charger' } };
    const result = buildAssetMovements([asset], [handover, returned, next], [])[0].cycles[0];
    assert.equal(result.returned?.assignCondition, 'Working with charger');
    const persistedReturn = { ...returned, assignment_record: { assign_note: '', return_note: 'Scratched' } };
    const persisted = buildAssetMovements([asset], [handover, persistedReturn, next], [])[0].cycles[0];
    assert.equal(persisted.returned?.assignCondition, '');
    assert.equal(persisted.returned?.verificationNotes, 'Scratched');
});

test('movement keeps the latest edit for the registered card and lists repair, retirement, corrections, and cancelled plans without duplicating transfers', () => {
    const transfer = event('transfer', 'Status Change', '2026-02-01', { status_type: 'Transfer BU', from_branch_name: 'Old BU', to_branch_name: 'New BU' });
    const repair = event('repair', 'Maintenance', '2026-02-02', { asset_status: 'maintenance' });
    const edit = event('edit-asset', 'Updated', '2026-02-03', { specs: 'Updated specs' });
    const retired = event('retire', 'Status Change', '2026-02-04', { asset_status: 'retired' });
    const planned = event('plan-old', 'Transfer Planned', '2026-02-05');
    const cancelled = event('cancel-old', 'Transfer Cancelled', '2026-02-06');
    const correction = { ...event('correct-assignment', 'Record Updated', '2026-02-07', { record_id: assigned.id, previous_revision: assigned.id }), entity_id: assigned.id };
    const row = buildAssetMovements([asset], [registered, assigned, transfer, repair, edit, retired, planned, cancelled, correction], [])[0];
    assert.deepEqual(row.statusChanges.map(item => item.id), ['transfer']);
    // Asset edits are not movement records; the Registered card shows the latest edit instead.
    assert.deepEqual(row.activity.map(item => item.id), ['cancel-old', 'plan-old', 'retire', 'repair']);
    assert.equal(row.latestUpdate?.id, 'edit-asset');
    assert.equal(row.pending, undefined);
});

test('transfer corrections hydrate saved fields and revision while preserving original movement identity', () => {
    const transfer = event('transfer', 'Status Change', '2026-01-20', { status_type: 'Transfer', status_type_id: 'transfer-bu',
        from_branch_id: 'old', from_site: 'Old Office', to_branch_id: 'new', to_site: 'New Office', remark: 'Original' });
    const correction = event('transfer-edit', 'Record Updated', '2026-01-21', { record_id: transfer.id,
        previous_revision: transfer.id, record_action: 'Status Change', to_site: 'Corrected Office', remark: 'Corrected' });
    const movement = buildAssetMovements([asset], [transfer, correction], [])[0];
    assert.equal(movement.statusChanges[0].id, transfer.id);
    assert.equal(movement.statusChanges[0].revision, correction.id);
    assert.equal(movement.statusChanges[0].metadata.to_site, 'Corrected Office');
    assert.equal(movement.statusChanges[0].metadata.from_site, 'Old Office');
    assert.equal(transfer.metadata?.remark, 'Original');
    const deleted = event('transfer-delete', 'Record Deleted', '2026-01-22', { record_id: transfer.id, previous_revision: correction.id });
    const afterDeletion = buildAssetMovements([asset], [transfer, correction, deleted], [])[0];
    assert.equal(afterDeletion.statusChanges.length, 0);
    assert.deepEqual(afterDeletion.activity, []);
});

test('movement, assignment and register locations follow the transfer effective date', () => {
    const movedToPinex = event('first-transfer', 'Status Change', '2026-12-14', {
        status_type: 'Transfer', effective_date: '2026-12-14',
        from_branch_id: 'ops', from_branch_name: 'OPS SOLUTIONS CO., LTD', from_site: 'OPS Site',
        to_branch_id: 'pinex', to_branch_name: 'PINEX AGRO CO., LTD', to_site: 'KampongThom',
    });
    const movedToSalon = event('second-transfer', 'Status Change', '2026-12-14', {
        status_type: 'Transfer', effective_date: '2026-12-18',
        from_branch_id: 'pinex', from_branch_name: 'PINEX AGRO CO., LTD', from_site: 'KampongThom',
        to_branch_id: 'salon', to_branch_name: 'PINEX SALON CO., LTD', to_site: 'Pinex Salon',
    });
    const inventory = { ...asset, branch_id: 'salon', branches: { id: 'salon', name: 'PINEX SALON CO., LTD' }, site: 'Pinex Salon' };
    const history = [next, movedToPinex, movedToSalon];
    const movements = (today: string) => buildAssetMovements([inventory], history, [], today)[0];
    const before = movements('2026-12-14');
    assert.deepEqual(before.currentLocation, {
        branchId: 'pinex', branchName: 'PINEX AGRO CO., LTD', site: 'KampongThom',
    });
    assert.equal(before.statusChanges[0].metadata.to_site, 'Pinex Salon');
    assert.equal(before.cycles[0].current, true);
    const assignment = before.cycles[0].assignment;
    assert.deepEqual(getAssignmentAssetLocation(assignment, inventory, history, '2026-12-17'), {
        businessUnit: 'PINEX AGRO CO., LTD', location: 'KampongThom',
    });
    const [registered] = getInventoryAssetsForDisplay([inventory], history, [], '2026-12-17');
    assert.equal(registered.branch_id, 'pinex');
    assert.equal(registered.branches?.name, 'PINEX AGRO CO., LTD');
    assert.equal(registered.site, 'KampongThom');
    assert.equal(inventory.branch_id, 'salon');
    assert.equal(inventory.site, 'Pinex Salon');
    const effective = movements('2026-12-18');
    assert.equal(effective.currentLocation.branchId, 'salon');
    assert.equal(effective.currentLocation.site, 'Pinex Salon');
    assert.deepEqual(getAssignmentAssetLocation(assignment, inventory, history, '2026-12-18'), {
        businessUnit: 'PINEX SALON CO., LTD', location: 'Pinex Salon',
    });
    assert.equal(getInventoryAssetsForDisplay([inventory], history, [], '2026-12-18')[0], inventory);
});

test('return records keep assignment attachments separate and respect cleared return attachments', () => {
    const assignFile = { name: 'handover.pdf', url: 'https://example.com/handover.pdf' };
    const returnFile = { name: 'return.pdf', url: 'https://example.com/return.pdf' };
    const assignment = { ...assigned, metadata: { ...assigned.metadata, attachments: [assignFile] } };
    const handback = { ...returned, metadata: { ...returned.metadata, attachments: [returnFile] } };
    const row = buildAssetMovements([asset], [registered, assignment, handback], [])[0];
    const cycle = row.cycles.find(item => item.assignment.assignmentId === 'cycle1')!;
    assert.deepEqual(cycle.assignment.attachments, [assignFile]);
    assert.deepEqual(cycle.returned?.attachments, [returnFile]);
    assert.deepEqual(cycle.returned?.assignAttachments, [assignFile]);
    const cleared = event('clear-return', 'Record Updated', '2026-01-12', { record_id: returned.id, previous_revision: returned.id, attachments: [] });
    cleared.entity_id = returned.id;
    const corrected = buildAssetMovements([asset], [registered, assignment, handback, cleared], [])[0];
    const correctedCycle = corrected.cycles.find(item => item.assignment.assignmentId === 'cycle1')!;
    assert.deepEqual(correctedCycle.returned?.attachments, []);
    assert.deepEqual(correctedCycle.returned?.assignAttachments, [assignFile]);
});

test('return locations use the return date even when inventory already has the future destination', () => {
    const inventory = {
        ...asset, employee_id: null, status: 'inventory', branch_id: 'salon',
        branches: { name: 'PINEX SALON CO., LTD' }, site: 'Pinex Salon',
    };
    const move = event('future-transfer', 'Status Change', '2026-12-14', {
        status_type: 'Transfer', effective_date: '2026-12-18',
        from_branch_id: 'pinex', from_branch_name: 'PINEX AGRO CO., LTD', from_site: 'KampongThom',
        to_branch_id: 'salon', to_branch_name: 'PINEX SALON CO., LTD', to_site: 'Pinex Salon',
    });
    const handback = event('handback', 'Returned', '2026-12-14', {
        employee_id: 'dara', effective_date: '2026-12-14', asset_branch_name: 'PINEX SALON CO., LTD', site: 'Pinex Salon',
    });
    const history = [move, handback];
    const [record] = buildAssignmentRecords([inventory], history, []);
    assert.deepEqual(getAssignmentAssetLocation(record, inventory, history, '2026-12-20'), {
        businessUnit: 'PINEX AGRO CO., LTD', location: 'KampongThom',
    });
    assert.deepEqual(getAssignmentAssetLocation(record, undefined, history, '2026-12-20'), {
        businessUnit: 'PINEX SALON CO., LTD', location: 'Pinex Salon',
    });
});
