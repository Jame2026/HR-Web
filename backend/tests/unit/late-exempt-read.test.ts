import assert from 'node:assert/strict';
import test from 'node:test';

import { exemptStoredRow } from '../../modules/attendance/services/attendance-reason-policy.js';

/**
 * Write-time exemption only covers the self check-in paths. A row from a
 * terminal import, or one written before the exemption existed, still carries
 * status 'late'. Every read path clears it, so no screen reports the six late.
 */

const storedLate = { id: 'r1', employee_id: 'e1', clock_in: '09:28:00', status: 'late', late_minutes: 88 };

test('an exempt employee reads on time even when the stored row says late', () => {
  const row = exemptStoredRow(storedLate, true);
  assert.equal(row.status, 'ontime');
  assert.equal(row.late_minutes, 0);
  assert.equal(row.late_exempt, true);
});

test('the real check-in time is never altered', () => {
  const row = exemptStoredRow(storedLate, true);
  assert.equal(row.clock_in, '09:28:00');
});

test('everyone else keeps the stored verdict', () => {
  const row = exemptStoredRow(storedLate, false);
  assert.equal(row.status, 'late');
  assert.equal(row.late_minutes, 88);
  assert.equal(row.late_exempt, false);
});

test('an already on-time row is unchanged for either population', () => {
  const stored = { status: 'ontime', late_minutes: 0 };
  for (const exempt of [true, false]) {
    const row = exemptStoredRow(stored, exempt);
    assert.equal(row.status, 'ontime');
    assert.equal(row.late_minutes, 0);
  }
});

test('an absent row keeps its own status', () => {
  const row = exemptStoredRow({ status: 'absent', late_minutes: 0 }, true);
  assert.equal(row.status, 'absent');
});
