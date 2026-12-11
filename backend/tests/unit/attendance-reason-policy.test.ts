import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DEFAULT_REASON_POLICY,
  earlyReasonRequired,
  lateReasonRequired,
  reasonPolicyFor,
} from '../../modules/attendance/services/attendance-reason-policy.js';

test('a role with no stored flags demands both reasons', () => {
  assert.deepEqual(reasonPolicyFor(null), { lateReason: true, earlyReason: true });
  assert.deepEqual(reasonPolicyFor({}), { lateReason: true, earlyReason: true });
  assert.deepEqual(reasonPolicyFor({ attendance_late_reason: null, attendance_early_reason: null }), {
    lateReason: true,
    earlyReason: true,
  });
});

test('the default policy is both demands on', () => {
  assert.deepEqual(DEFAULT_REASON_POLICY, { lateReason: true, earlyReason: true });
});

test('a role can waive the late reason without waiving the early one', () => {
  assert.deepEqual(reasonPolicyFor({ attendance_late_reason: false }), { lateReason: false, earlyReason: true });
  assert.deepEqual(reasonPolicyFor({ attendance_early_reason: false }), { lateReason: true, earlyReason: false });
});

test('explicit false is honoured rather than treated as missing', () => {
  // `??` must not fall through on a real false; `||` would have been a bug.
  const role = { attendance_late_reason: false, attendance_early_reason: false };
  assert.deepEqual(reasonPolicyFor(role), { lateReason: false, earlyReason: false });
});

// --- timing rule and role policy both have to agree ---------------------

test('a late punch needs a reason only when the role still asks for one', () => {
  const late = { required: true };
  assert.equal(lateReasonRequired({ lateReason: true, earlyReason: true }, late), true);
  assert.equal(lateReasonRequired({ lateReason: false, earlyReason: true }, late), false);
});

test('a role cannot create a demand the shift did not', () => {
  // On time: the shift says no reason is needed, so the role flag is irrelevant.
  const onTime = { required: false };
  assert.equal(lateReasonRequired({ lateReason: true, earlyReason: true }, onTime), false);
  assert.equal(earlyReasonRequired({ lateReason: true, earlyReason: true }, { required: false }), false);
});

test('an early check-out needs a reason only when the role still asks for one', () => {
  const early = { required: true };
  assert.equal(earlyReasonRequired({ lateReason: true, earlyReason: true }, early), true);
  assert.equal(earlyReasonRequired({ lateReason: true, earlyReason: false }, early), false);
});

test('waiving the late reason does not waive the early one and vice versa', () => {
  const lateOff = { lateReason: false, earlyReason: true };
  assert.equal(lateReasonRequired(lateOff, { required: true }), false);
  assert.equal(earlyReasonRequired(lateOff, { required: true }), true);

  const earlyOff = { lateReason: true, earlyReason: false };
  assert.equal(lateReasonRequired(earlyOff, { required: true }), true);
  assert.equal(earlyReasonRequired(earlyOff, { required: true }), false);
});
