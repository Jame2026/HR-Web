import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { assertAdvanceNotice, earliestAdvanceStart } from '../policies/leave-type-rules.js';
import { findRangeRule, normalizeLeaveTypePolicyConfig } from '../policies/leave-type-policy-config.js';

const monFri = [0, 1, 1, 1, 1, 1, 0];

describe('advance notice', () => {
  const type = (rules: unknown[], rate = 1) => ({
    code: 'AL',
    name: 'Annual Leave',
    request_in_advance: true,
    rate,
    policy_config: { advance_notice_rules: rules, working_week: monFri },
  });
  const rules = [
    { from_days: 0, to_days: 2, business_days: 1 },
    { from_days: 3, to_days: 0, business_days: 5 },
  ];
  const today = '2026-12-16';

  test('business days skip off days', () => {
    assert.equal(earliestAdvanceStart('2026-12-18', 1, monFri), '2026-12-21');
    assert.equal(earliestAdvanceStart(today, 0, monFri), today);
    assert.equal(earliestAdvanceStart(today, 5, monFri), '2026-12-23');
  });

  test('the rule is picked by the deducted days', () => {
    assert.doesNotThrow(() => assertAdvanceNotice(type(rules), { ownRequest: true, startDate: '2026-12-17', days: 2, today }));
    assert.throws(() => assertAdvanceNotice(type(rules), { ownRequest: true, startDate: '2026-12-17', days: 3, today }), /5 business day/);
    assert.doesNotThrow(() => assertAdvanceNotice(type(rules), { ownRequest: true, startDate: '2026-12-23', days: 3, today }));
  });

  test('the rate changes the deducted days', () => {
    assert.throws(() => assertAdvanceNotice(type(rules, 1.5), { ownRequest: true, startDate: '2026-12-17', days: 2, today }), /5 business day/);
  });

  test('without rules only past dates are refused', () => {
    assert.throws(() => assertAdvanceNotice(type([]), { ownRequest: true, startDate: '2026-12-15', days: 1, today }), /in advance/);
    assert.doesNotThrow(() => assertAdvanceNotice(type([]), { ownRequest: true, startDate: today, days: 1, today }));
  });

  test('HR creating for someone else is not checked', () => {
    assert.doesNotThrow(() => assertAdvanceNotice(type(rules), { ownRequest: false, startDate: '2026-12-01', days: 9, today }));
  });
});

describe('range rules', () => {
  test('to 0 means no upper limit', () => {
    const rules = [{ from_days: 3, to_days: 0 }];
    assert.equal(findRangeRule(rules, 2), null);
    assert.ok(findRangeRule(rules, 30));
  });

  test('rules are cleaned on save', () => {
    const policy = normalizeLeaveTypePolicyConfig('SL', {
      attachment_rules: [{ from_days: 3, to_days: 1 }],
      advance_notice_rules: [{ from_days: -2, to_days: 4, business_days: 2.6 }],
    });
    assert.deepEqual(policy.attachment_rules, [{ from_days: 3, to_days: 3 }]);
    assert.deepEqual(policy.advance_notice_rules, [{ from_days: 0, to_days: 4, business_days: 3 }]);
  });
});

describe('day counting', () => {
  test('days worked follows days in a month', () => {
    const working = normalizeLeaveTypePolicyConfig('AL', { prorate_template: 'actual_shift', actual_working_day_mode: 'actual_calendar' });
    assert.equal(working.actual_working_day_mode, 'actual_shift');
    const calendar = normalizeLeaveTypePolicyConfig('AL', { prorate_template: 'actual_calendar', actual_working_day_mode: 'actual_shift' });
    assert.equal(calendar.actual_working_day_mode, 'actual_calendar');
  });

  test('a fixed number keeps the chosen days worked', () => {
    const fixed = normalizeLeaveTypePolicyConfig('AL', { prorate_template: 'manual', actual_working_day_mode: 'actual_shift' });
    assert.equal(fixed.actual_working_day_mode, 'actual_shift');
  });

  test('the balance type alone decides a full year upfront', () => {
    assert.equal(normalizeLeaveTypePolicyConfig('SL', { is_yearly_entitlement: false }).is_yearly_entitlement, true);
  });
});
