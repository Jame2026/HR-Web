import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  completedServiceMonths,
  pickEntitlementBand,
  type EntitlementRuleEmployee,
  type EntitlementRuleRow,
} from '../policies/leave-entitlement-rule-band.js';
import { leaveDaysInsideRange } from '../policies/leave-monthly-request-cap.js';
import { resolveConfirmation } from '../policies/leave-balance-policy.js';

const localEmployee: EntitlementRuleEmployee = {
  nationality: 'Cambodian',
  contract_type: 'FDC',
  department: 'Operations',
  start_date: new Date('2025-03-15T00:00:00.000Z'),
  join_date: new Date('2025-01-01T00:00:00.000Z'),
};

function rule(overrides: Partial<EntitlementRuleRow> & { targetType: string; values?: string[]; annualDays: number }): EntitlementRuleRow {
  return {
    id: overrides.id ?? `rule-${overrides.targetType}-${overrides.annualDays}`,
    code: overrides.code ?? overrides.targetType,
    name: overrides.name ?? overrides.targetType,
    status: overrides.status ?? 'Active',
    target_criteria: { type: overrides.targetType, values: overrides.values ?? [] },
    created_at: overrides.created_at ?? new Date('2026-01-01T00:00:00.000Z'),
    entitlements: overrides.entitlements ?? [{
      leave_type_code: 'AL',
      bands: [
        { from_month: 0, to_month: 12, annual_days: overrides.annualDays, monthly_days: 0, max_request_monthly: 3 },
        { from_month: 13, to_month: 0, annual_days: overrides.annualDays + 2, monthly_days: 0, max_request_monthly: 0 },
      ],
    }],
  };
}

describe('completedServiceMonths', () => {
  test('counts whole months completed up to the leave date', () => {
    const start = new Date('2025-03-15T00:00:00.000Z');
    assert.equal(completedServiceMonths(start, '2025-03-14'), 0);
    assert.equal(completedServiceMonths(start, '2025-04-14'), 0);
    assert.equal(completedServiceMonths(start, '2025-04-15'), 1);
    assert.equal(completedServiceMonths(start, '2026-03-15'), 12);
    assert.equal(completedServiceMonths(null, '2026-03-15'), 0);
  });
});

describe('pickEntitlementBand', () => {
  test('the most specific matching rule wins over a broader one', () => {
    const rules = [
      rule({ targetType: 'nationality', values: ['Khmer'], annualDays: 18 }),
      rule({ targetType: 'department', values: ['Operations'], annualDays: 21 }),
      rule({ targetType: 'all', annualDays: 15 }),
    ];
    const matched = pickEntitlementBand(rules, 'AL', localEmployee, '2025-06-01');
    assert.equal(matched?.band.annual_days, 21);
    assert.equal(matched?.ruleCode, 'department');
  });

  test('a tie at the same level goes to the oldest rule', () => {
    const rules = [
      rule({ id: 'newer', targetType: 'nationality', values: ['Local'], annualDays: 20, created_at: new Date('2026-05-01T00:00:00.000Z') }),
      rule({ id: 'older', targetType: 'nationality', values: ['Cambodian'], annualDays: 18, created_at: new Date('2026-01-01T00:00:00.000Z') }),
    ];
    assert.equal(pickEntitlementBand(rules, 'AL', localEmployee, '2025-06-01')?.ruleId, 'older');
  });

  test('the band is chosen by months of service at the leave date', () => {
    const rules = [rule({ targetType: 'all', annualDays: 18 })];
    assert.equal(pickEntitlementBand(rules, 'AL', localEmployee, '2026-03-14')?.band.annual_days, 18);
    assert.equal(pickEntitlementBand(rules, 'AL', localEmployee, '2026-04-15')?.band.annual_days, 20);
  });

  test('disabled rules, other leave types and non-matching targets are ignored', () => {
    const rules = [
      rule({ targetType: 'all', annualDays: 30, status: 'Disabled' }),
      rule({ targetType: 'nationality', values: ['Expat'], annualDays: 25 }),
    ];
    assert.equal(pickEntitlementBand(rules, 'AL', localEmployee, '2025-06-01'), null);
    assert.equal(pickEntitlementBand([rule({ targetType: 'all', annualDays: 18 })], 'SL', localEmployee, '2025-06-01'), null);
  });
});

describe('leaveDaysInsideRange', () => {
  test('splits a request across months in proportion to its calendar days', () => {
    const request = { start_date: '2026-01-30', end_date: '2026-02-02', days: 4 };
    assert.equal(leaveDaysInsideRange(request, '2026-01-01', '2026-01-31'), 2);
    assert.equal(leaveDaysInsideRange(request, '2026-02-01', '2026-02-28'), 2);
    assert.equal(leaveDaysInsideRange(request, '2026-03-01', '2026-03-31'), 0);
  });
});

describe('probation applies to Full-Time employees only', () => {
  const policy = { require_probation_confirmation: true, probation_length_months: 3 };
  const joined = new Date('2026-02-02T00:00:00.000Z');

  test('a Full-Time employee is confirmed after the probation length', () => {
    const result = resolveConfirmation(policy, { al_confirmed_at: null, start_date: joined, join_date: joined, employment_type: 'Full-Time' });
    assert.equal(result.source, 'probation_length');
    assert.equal(result.date?.toISOString().slice(0, 10), '2026-05-02');
  });

  test('HR confirmation ends probation early for Full-Time staff', () => {
    const confirmed = new Date('2026-03-01T00:00:00.000Z');
    const result = resolveConfirmation(policy, { al_confirmed_at: confirmed, start_date: joined, join_date: joined, employment_type: 'FULL TIME' });
    assert.equal(result.source, 'hr');
  });

  test('other employee types have no probation', () => {
    const result = resolveConfirmation(policy, { al_confirmed_at: null, start_date: joined, join_date: joined, employment_type: 'Part-Time' });
    assert.equal(result.source, 'joining_date');
    assert.equal(result.date?.toISOString().slice(0, 10), '2026-02-02');
  });
});
