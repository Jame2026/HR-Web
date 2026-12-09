import assert from 'node:assert/strict';
import test from 'node:test';
import { employeeAssetLocations } from '../../modules/employees/services/employee-asset-location.js';
import { getCambodiaDateStr } from '../../utils/time.js';

function transfer(id = 'transfer', date = '2026-12-08', from = 'OPS', to = 'PINEX') {
  return { id, entity_id: 'asset', action: 'Status Change', created_at: new Date('2026-12-06T01:00:00Z'),
    metadata: { status_type: 'Transfer', effective_date: date, from_branch_name: from,
      from_site: `${from} Site`, to_branch_name: to, to_site: `${to} Site` } };
}

test('employee location remains at the source until the transfer effective date', () => {
  const events = [transfer()];
  assert.deepEqual(employeeAssetLocations(events, [], '2026-12-07').get('asset'), {
    branches: { name: 'OPS' }, site: 'OPS Site',
  });
  // On the effective date the stored destination becomes authoritative.
  assert.equal(employeeAssetLocations(events, [], '2026-12-08').has('asset'), false);
  assert.equal(employeeAssetLocations(events, [], '2026-12-09').has('asset'), false);
  assert.equal(getCambodiaDateStr(new Date('2026-12-07T17:00:00Z')), '2026-12-08');
});

test('multiple future transfers show the last effective destination or earliest future source', () => {
  const events = [transfer('later', '2026-12-10', 'PINEX', 'SALON'), transfer()];
  assert.equal(employeeAssetLocations(events, [], '2026-12-07').get('asset')?.branches?.name, 'OPS');
  assert.equal(employeeAssetLocations(events, [], '2026-12-08').get('asset')?.branches?.name, 'PINEX');
  assert.equal(employeeAssetLocations(events, [], '2026-12-10').has('asset'), false);
});

test('transfer edits, explicit site clears and deletions are respected', () => {
  const events = [transfer()];
  const edit = { id: 'edit', entity_id: 'transfer', action: 'Record Updated', created_at: new Date('2026-12-06'),
    metadata: { previous_revision: 'transfer', effective_date: '2026-12-12', from_site: null } };
  assert.deepEqual(employeeAssetLocations(events, [edit], '2026-12-09').get('asset'), {
    branches: { name: 'OPS' }, site: null,
  });
  const removed = { ...edit, id: 'deleted', action: 'Record Deleted', metadata: { previous_revision: 'edit' } };
  assert.equal(employeeAssetLocations(events, [edit, removed], '2026-12-09').has('asset'), false);
});

test('assets without future transfer history use inventory and unrelated revisions are ignored', () => {
  assert.equal(employeeAssetLocations([], [], '2026-12-06').size, 0);
  const unrelated = { id: 'edit', entity_id: 'other', action: 'Record Deleted', created_at: new Date(),
    metadata: { previous_revision: 'transfer' } };
  assert.equal(employeeAssetLocations([transfer()], [unrelated], '2026-12-06').get('asset')?.branches?.name, 'OPS');
});
