import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAnnualLeaveAccrual,
  calculateSeniorityDays,
  isContractEligibleForAnnualLeave,
  type AnnualLeaveAccrualPolicy,
} from '../services/annual-leave-carry-forward.js';
import {
  cloneDefaultPartialMonthRules,
  roundByPolicy,
  validatePartialMonthRules,
  type PartialMonthRule,
} from '../policies/leave-prorate-rules.js';
import {
  defaultLeaveTypePolicyConfig,
  normalizeLeaveTypePolicyConfig,
  resolveAnnualAllowance,
  resolveMonthlyEntitlement,
} from '../policies/leave-type-policy-config.js';
import { effectiveConfirmationDate, previousYearCarry } from '../policies/leave-balance-policy.js';

const rulesPolicy: AnnualLeaveAccrualPolicy = {
  allow_prorate: true,
  monthly_entitlement_days: 1.5,
  partial_month_method: 'earning_rules',
  partial_month_rules: cloneDefaultPartialMonthRules(),
  rounding_precision: 1,
  rounding_method: 'nearest',
  retroactive_probation_accrual: true,
  probation_early_exit: 'forfeit',
};

function accrue(overrides: Partial<Parameters<typeof calculateAnnualLeaveAccrual>[0]> = {}, policy: AnnualLeaveAccrualPolicy = rulesPolicy) {
  return calculateAnnualLeaveAccrual({
    year: 2026,
    joinDate: '2026-01-01',
    contractType: '2-YEAR FDC',
    confirmedAt: '2026-01-01',
    asOf: '2026-12-31',
    policy,
    ...overrides,
  });
}

describe('monthly accrual', () => {
  test('full year accrues the configured monthly entitlement', () => {
    const result = accrue();
    assert.equal(result.days, 18);
    assert.equal(result.months.length, 12);
    assert.equal(result.status, 'credited');
  });

  test('monthly entitlement is configurable, not fixed at 1.5', () => {
    const result = accrue({}, { ...rulesPolicy, monthly_entitlement_days: 2 });
    assert.equal(result.days, 24);
  });

  test('accrual stops at the as-of date', () => {
    assert.equal(accrue({ asOf: '2026-03-31' }).days, 4.5);
    assert.equal(accrue({ asOf: '2026-03-30' }).days, 3);
  });
});

describe('joining and exit with earning rules', () => {
  test('joining on day 1 earns a full month', () => {
    const result = accrue({ joinDate: '2026-10-01', confirmedAt: '2026-10-01' });
    assert.equal(result.months[0].days, 1.5);
    assert.equal(result.months[0].isProratedMonth, false);
  });

  test('joining on day 15 of a 31-day month gives 17 days and earns 1', () => {
    const result = accrue({ joinDate: '2026-10-15', confirmedAt: '2026-10-15' });
    assert.equal(result.months[0].eligibleDays, 17);
    assert.equal(result.months[0].days, 1);
    assert.equal(result.days, 4);
  });

  test('joining on day 21 of a 31-day month gives 11 days and earns 0', () => {
    const result = accrue({ joinDate: '2026-10-21', confirmedAt: '2026-10-21' });
    assert.equal(result.months[0].eligibleDays, 11);
    assert.equal(result.months[0].days, 0);
    assert.equal(result.days, 3);
  });

  test('exit on day 15 earns 1 and exit on day 21 earns 1.5', () => {
    assert.equal(accrue({ exitDate: '2026-03-15' }).months.at(-1)?.days, 1);
    assert.equal(accrue({ exitDate: '2026-03-21' }).months.at(-1)?.days, 1.5);
    assert.equal(accrue({ exitDate: '2026-03-21' }).days, 4.5);
  });

  test('earning rule thresholds come from configuration', () => {
    const rules: PartialMonthRule[] = [
      { id: 'a', operator: 'lt', min_days: null, max_days: 10, earning: 0, priority: 1, is_active: true },
      { id: 'b', operator: 'gte', min_days: 10, max_days: null, earning: 0.5, priority: 2, is_active: true },
    ];
    const result = accrue({ joinDate: '2026-10-21', confirmedAt: '2026-10-21' }, { ...rulesPolicy, partial_month_rules: rules });
    assert.equal(result.months[0].days, 0.5);
  });

  test('proportional method shares the monthly entitlement by eligible days', () => {
    const result = accrue({ joinDate: '2026-10-15', confirmedAt: '2026-10-15' }, { ...rulesPolicy, partial_month_method: 'proportional' });
    assert.equal(result.months[0].days, 0.8);
  });
});

describe('probation', () => {
  test('accrual during probation is pending and not usable', () => {
    const result = accrue({ joinDate: '2026-10-01', confirmedAt: null });
    assert.equal(result.days, 0);
    assert.equal(result.pendingDays, 4.5);
    assert.equal(result.status, 'pending_probation');
  });

  test('confirmation credits the history from the joining date', () => {
    const result = calculateAnnualLeaveAccrual({
      year: 2026,
      joinDate: '2026-10-01',
      contractType: 'FDC',
      confirmedAt: '2027-01-01',
      asOf: '2027-01-01',
      policy: rulesPolicy,
    });
    assert.equal(result.status, 'credited');
    assert.equal(result.days, 4.5);
  });

  test('without retroactive accrual, earning starts at the confirmation date', () => {
    const result = accrue(
      { joinDate: '2026-10-01', confirmedAt: '2026-12-01' },
      { ...rulesPolicy, retroactive_probation_accrual: false },
    );
    assert.equal(result.days, 1.5);
  });

  test('leaving before confirmation follows the configured treatment', () => {
    const exitBeforeConfirmation = { joinDate: '2026-10-01', confirmedAt: null, exitDate: '2026-11-30' };
    const forfeit = accrue(exitBeforeConfirmation);
    assert.equal(forfeit.status, 'forfeited');
    assert.equal(forfeit.days, 0);
    assert.equal(forfeit.pendingDays, 3);

    const credit = accrue(exitBeforeConfirmation, { ...rulesPolicy, probation_early_exit: 'credit' });
    assert.equal(credit.status, 'credited');
    assert.equal(credit.days, 3);

    const manual = accrue(exitBeforeConfirmation, { ...rulesPolicy, probation_early_exit: 'manual' });
    assert.equal(manual.status, 'manual_review');
    assert.equal(manual.days, 0);
  });
});

describe('contract eligibility', () => {
  test('excluded contract types earn nothing', () => {
    const result = accrue({}, { ...rulesPolicy, excluded_entitlement_contract_types: ['FDC'] });
    assert.equal(result.eligible, false);
    assert.equal(result.days, 0);
  });

  test('eligible list limits who accrues', () => {
    assert.equal(isContractEligibleForAnnualLeave('PERMANENT (UDC)', [], ['UDC']), true);
    assert.equal(isContractEligibleForAnnualLeave('2-YEAR FDC', [], ['UDC']), false);
  });

  test('no contract names are excluded unless configured', () => {
    assert.equal(isContractEligibleForAnnualLeave('Internship', []), true);
  });
});

describe('rounding', () => {
  test('supported rounding methods', () => {
    assert.equal(roundByPolicy(1.25, 1, 'nearest'), 1.3);
    assert.equal(roundByPolicy(1.21, 1, 'up'), 1.3);
    assert.equal(roundByPolicy(1.29, 1, 'down'), 1.2);
    assert.equal(roundByPolicy(1.3, 1, 'nearest_half'), 1.5);
    assert.equal(roundByPolicy(1.755, 2, 'nearest'), 1.76);
    assert.equal(roundByPolicy(1.6, 0, 'nearest'), 2);
  });

  test('a 21-day allowance accrues 1.75 per month and rounds per policy', () => {
    const twoDecimals = accrue({ asOf: '2026-01-31' }, { ...rulesPolicy, monthly_entitlement_days: 1.75, rounding_precision: 2 });
    assert.equal(twoDecimals.days, 1.75);
  });
});

describe('earning rule validation', () => {
  test('default rules are valid', () => {
    assert.deepEqual(validatePartialMonthRules(cloneDefaultPartialMonthRules()).errors, []);
  });

  test('gaps are reported', () => {
    const rules = cloneDefaultPartialMonthRules().filter((rule) => rule.id !== 'rule-15-to-20');
    const { errors } = validatePartialMonthRules(rules);
    assert.match(errors.join(' '), /15–20/);
  });

  test('overlaps with the same priority are conflicts, different priority is a warning', () => {
    const rules = cloneDefaultPartialMonthRules();
    rules[1] = { ...rules[1], max_days: 22 };
    const warn = validatePartialMonthRules(rules);
    assert.deepEqual(warn.errors, []);
    assert.equal(warn.warnings.length, 1);

    rules[1] = { ...rules[1], priority: rules[2].priority };
    assert.ok(validatePartialMonthRules(rules).errors.some((message) => message.includes('same priority')));
  });

  test('a range needs a valid minimum and maximum', () => {
    const rules = cloneDefaultPartialMonthRules();
    rules[1] = { ...rules[1], min_days: 20, max_days: 15 };
    assert.ok(validatePartialMonthRules(rules).errors.some((message) => message.includes('greater than')));
  });
});

describe('seniority and policy defaults', () => {
  test('seniority adds days per completed service step', () => {
    const policy = { seniority_enabled: true, seniority_every_years: 3, seniority_extra_days: 1 };
    assert.equal(calculateSeniorityDays('2020-06-01', '2026-05-31', policy), 1);
    assert.equal(calculateSeniorityDays('2020-06-01', '2026-06-01', policy), 2);
    assert.equal(calculateSeniorityDays('2020-06-01', '2026-06-01', { ...policy, seniority_enabled: false }), 0);
  });

  test('stored configs without the new fields keep current behaviour', () => {
    const config = normalizeLeaveTypePolicyConfig('AL', { allow_prorate: true, balance_type: 'monthly' });
    assert.equal(config.partial_month_method, 'proportional');
    assert.equal(config.retroactive_probation_accrual, true);
    assert.equal(config.probation_early_exit, 'forfeit');
    assert.equal(config.partial_month_rules.length, 3);
  });

  test('monthly entitlement uses the employee allowance or the fixed amount', () => {
    const base = defaultLeaveTypePolicyConfig('AL');
    assert.equal(resolveAnnualAllowance(base, 21), 21);
    assert.equal(resolveMonthlyEntitlement(base, 21), 1.75);
    assert.equal(resolveAnnualAllowance(base, 0), 0);
    assert.equal(resolveMonthlyEntitlement(base, 0), 0);
    assert.equal(resolveAnnualAllowance(base, null), 18);
    const fixed = { ...base, monthly_entitlement_source: 'fixed' as const, fixed_monthly_entitlement_days: 2 };
    assert.equal(resolveMonthlyEntitlement(fixed, 21), 2);
  });
});

describe('confirmation requirement', () => {
  const facts = { al_confirmed_at: null, start_date: null, join_date: new Date('2026-10-01T00:00:00.000Z') };

  test('off by default: unconfirmed employees accrue from the joining date', () => {
    const policy = defaultLeaveTypePolicyConfig('AL');
    assert.equal(policy.require_probation_confirmation, false);
    assert.deepEqual(effectiveConfirmationDate(policy, facts), facts.join_date);
  });

  test('on: only a real confirmation date counts', () => {
    const policy = { ...defaultLeaveTypePolicyConfig('AL'), require_probation_confirmation: true };
    assert.equal(effectiveConfirmationDate(policy, facts), null);
    const stamped = new Date('2026-12-01T00:00:00.000Z');
    assert.deepEqual(effectiveConfirmationDate(policy, { ...facts, al_confirmed_at: stamped }), stamped);
  });
});

describe('working week', () => {
  const proportional: AnnualLeaveAccrualPolicy = {
    ...rulesPolicy,
    partial_month_method: 'proportional',
    prorate_template: 'manual',
    prorate_manual_days: 26,
    actual_working_day_mode: 'actual_shift',
    rounding_precision: 2,
  };
  const joinMonth = (policy: AnnualLeaveAccrualPolicy) => accrue({ joinDate: '2026-09-16', confirmedAt: '2026-09-16' }, policy).months[0];

  test('defaults to Monday to Friday', () => {
    const month = joinMonth(proportional);
    assert.equal(month.eligibleDays, 11);
    assert.equal(month.days, 0.63);
  });

  test('Saturday morning counts as half a day', () => {
    const month = joinMonth({ ...proportional, working_week: [0, 1, 1, 1, 1, 1, 0.5] });
    assert.equal(month.eligibleDays, 12);
    assert.equal(month.days, 0.69);
  });

  test('full Saturday counts as a whole day', () => {
    const month = joinMonth({ ...proportional, working_week: [0, 1, 1, 1, 1, 1, 1] });
    assert.equal(month.eligibleDays, 13);
    assert.equal(month.days, 0.75);
  });

  test('working days in the month follow the working week', () => {
    const month = joinMonth({ ...proportional, prorate_template: 'actual_shift', working_week: [0, 1, 1, 1, 1, 1, 0.5] });
    assert.equal(month.days, 0.75);
  });

  test('invalid working weeks fall back to Monday to Friday', () => {
    const config = normalizeLeaveTypePolicyConfig('AL', { working_week: [0, 0, 0, 0, 0, 0, 0] });
    assert.deepEqual(config.working_week, [0, 1, 1, 1, 1, 1, 0]);
    const kept = normalizeLeaveTypePolicyConfig('AL', { working_week: [0, 1, 1, 1, 1, 1, 0.5] });
    assert.deepEqual(kept.working_week, [0, 1, 1, 1, 1, 1, 0.5]);
  });
});

describe('probation across the year end', () => {
  const lastYear = (confirmedAt: string | null, asOf: string) =>
    calculateAnnualLeaveAccrual({
      year: 2026,
      joinDate: '2026-08-03',
      contractType: 'Internship',
      confirmedAt,
      asOf,
      policy: rulesPolicy,
    });

  test('last year stays pending while the employee is not confirmed', () => {
    const result = lastYear(null, '2027-02-03');
    assert.equal(result.status, 'pending_probation');
    assert.equal(result.days, 0);
    assert.equal(result.pendingDays, 7.5);
  });

  test('last year is credited once the employee is confirmed', () => {
    const result = lastYear('2027-02-03', '2027-02-10');
    assert.equal(result.status, 'credited');
    assert.equal(result.days, 7.5);
  });
});

describe('carry forward from last year', () => {
  const policy = normalizeLeaveTypePolicyConfig('AL', {
    max_carry_over_days: 6,
    carry_over_min_balance: 0,
    require_probation_confirmation: true,
  });
  const employee = (overrides: Partial<Parameters<typeof previousYearCarry>[0]['emp']> = {}) => ({
    join_date: new Date('2025-01-01T00:00:00.000Z'),
    start_date: null,
    al_confirmed_at: new Date('2025-01-01T00:00:00.000Z'),
    contract_type: '2-YEAR FDC',
    annual_leave_days: 18,
    last_working_day: null,
    ...overrides,
  });
  const carry = (options: { emp?: ReturnType<typeof employee>; used?: number; carriedIn?: number; policyOverride?: Partial<typeof policy> } = {}) =>
    previousYearCarry({
      year: 2027,
      asOf: '2027-02-03',
      emp: options.emp ?? employee(),
      policy: { ...policy, ...options.policyOverride },
      annualAllowance: 18,
      monthlyEntitlement: 1.5,
      carriedIntoPreviousYear: options.carriedIn ?? 0,
      usedInPreviousYear: options.used ?? 0,
    });

  test('unused leave is carried up to the maximum', () => {
    const result = carry({ used: 10 });
    assert.equal(result?.yearEndBalance, 8);
    assert.equal(result?.carried, 6);
    assert.equal(result?.forfeited, 2);
    assert.equal(result?.pending, false);
  });

  test('the carry follows the current policy', () => {
    assert.equal(carry({ used: 10, policyOverride: { max_carry_over_days: 10 } })?.carried, 8);
    assert.equal(carry({ used: 10, policyOverride: { carry_over_min_balance: 9 } })?.carried, 0);
    assert.equal(carry({ used: 10, policyOverride: { allow_carry_over: false } })?.carried, 0);
  });

  test('probation months carry as pending until confirmation', () => {
    const result = carry({ emp: employee({ join_date: new Date('2026-08-03T00:00:00.000Z'), al_confirmed_at: null }) });
    assert.equal(result?.pending, true);
    assert.equal(result?.earned, 7.4);
    assert.equal(result?.carried, 6);
  });

  test('confirmed probation months carry as usable', () => {
    const result = carry({
      emp: employee({
        join_date: new Date('2026-08-03T00:00:00.000Z'),
        al_confirmed_at: new Date('2027-02-01T00:00:00.000Z'),
      }),
    });
    assert.equal(result?.pending, false);
    assert.equal(result?.carried, 6);
  });
});

describe('probation length', () => {
  const joined = { join_date: new Date('2026-04-27T00:00:00.000Z'), start_date: null, al_confirmed_at: null };
  const blocking = { require_probation_confirmation: true, probation_length_months: 3 };

  test('employees are confirmed automatically after the probation length', () => {
    const result = effectiveConfirmationDate(blocking, joined);
    assert.equal(result?.toISOString().slice(0, 10), '2026-07-27');
  });

  test('end of month dates stay inside the month', () => {
    const result = effectiveConfirmationDate(
      { require_probation_confirmation: true, probation_length_months: 1 },
      { ...joined, join_date: new Date('2026-01-31T00:00:00.000Z') },
    );
    assert.equal(result?.toISOString().slice(0, 10), '2026-02-28');
  });

  test('a confirmation date set by HR wins', () => {
    const hr = new Date('2026-06-01T00:00:00.000Z');
    assert.equal(effectiveConfirmationDate(blocking, { ...joined, al_confirmed_at: hr }), hr);
  });

  test('zero months waits for HR', () => {
    assert.equal(effectiveConfirmationDate({ ...blocking, probation_length_months: 0 }, joined), null);
  });
});
