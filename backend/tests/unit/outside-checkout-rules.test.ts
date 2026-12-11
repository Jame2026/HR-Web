import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canCheckOutOutside,
  earlyLeaveForCheckout,
  outsideCheckoutBlockedReason,
} from '../../modules/attendance/services/outside-checkout-rules.js';

const allowed = { hasClockOut: false, hasActiveOutsideSession: false, taskBlocked: false };

test('a day with no check-in can still be checked out from outside', () => {
  assert.equal(outsideCheckoutBlockedReason(allowed), null);
  assert.equal(canCheckOutOutside(allowed), true);
});

test('a completed day is refused', () => {
  assert.match(String(outsideCheckoutBlockedReason({ ...allowed, hasClockOut: true })), /already checked out/i);
  assert.equal(canCheckOutOutside({ ...allowed, hasClockOut: true }), false);
});

test('an open outside session must be ended first', () => {
  assert.match(String(outsideCheckoutBlockedReason({ ...allowed, hasActiveOutsideSession: true })), /active outside session/i);
  assert.equal(canCheckOutOutside({ ...allowed, hasActiveOutsideSession: true }), false);
});

test('an unstarted Working Outside record is reported as its own reason', () => {
  assert.match(String(outsideCheckoutBlockedReason({ ...allowed, taskBlocked: true })), /Working Outside/i);
  assert.equal(canCheckOutOutside({ ...allowed, taskBlocked: true }), false);
});

test('early leave is kept only when an arrival exists to measure from', () => {
  assert.deepEqual(earlyLeaveForCheckout(true, { earlyMinutes: 45, isEarly: true }), { earlyMinutes: 45, isEarly: true });
  // No check-in means no arrival, so a checkout cannot be scored as leaving early.
  assert.deepEqual(earlyLeaveForCheckout(false, { earlyMinutes: 45, isEarly: true }), { earlyMinutes: 0, isEarly: false });
});
