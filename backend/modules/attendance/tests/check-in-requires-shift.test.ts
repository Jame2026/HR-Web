import assert from 'node:assert/strict';
import test from 'node:test';
import { checkInBlockReason } from '../services/shift-window.js';

test('an assigned shift allows check-in', () => {
  for (const source of ['assignment', 'template'] as const) {
    assert.equal(checkInBlockReason({ hasShift: true, isOff: false, source }), null);
  }
});

test('branch hours or no schedule at all do not count as a shift', () => {
  assert.match(checkInBlockReason({ hasShift: true, isOff: false, source: 'site' })!, /No shift/);
  assert.match(checkInBlockReason({ hasShift: false, isOff: false, source: 'default' })!, /No shift/);
});

test('a day off is refused with its own message', () => {
  assert.match(checkInBlockReason({ hasShift: false, isOff: true, source: 'template' })!, /day off/);
});
