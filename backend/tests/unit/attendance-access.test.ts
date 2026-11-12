import assert from 'node:assert/strict';
import test from 'node:test';
import { canAccessAttendance } from '../../modules/attendance/policies/attendance-access-policy.js';

const denied = { write: false, global: false, branchAdmin: false, own: false, directReport: false, branchView: false, globalView: false };

test('read access covers own, reports and granted scopes', () => {
  assert.equal(canAccessAttendance(denied), false);
  for (const field of ['own', 'directReport', 'branchView', 'globalView', 'branchAdmin', 'global'] as const) {
    assert.equal(canAccessAttendance({ ...denied, [field]: true }), true, field);
  }
});

test('attendance edits require global or branch administration', () => {
  const write = { ...denied, write: true };
  for (const field of ['own', 'directReport', 'branchView', 'globalView'] as const) {
    assert.equal(canAccessAttendance({ ...write, [field]: true }), false, field);
  }
  assert.equal(canAccessAttendance({ ...write, branchAdmin: true }), true);
  assert.equal(canAccessAttendance({ ...write, global: true }), true);
});
