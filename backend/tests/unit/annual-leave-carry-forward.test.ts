import assert from 'node:assert/strict';
import test from 'node:test';

import {
  AL_CARRY_FORWARD_CAP,
  calculateCarryForward,
  calculateAnnualLeaveAccrual,
  leaveDaysInsideYear,
  proratedMonthDays,
  roundDays,
} from '../../modules/leave/services/annual-leave-carry-forward.js';
import {
  carryForwardSkipReason,
  splitProbationBackfill,
  type YearEndEmployeeFacts,
} from '../../modules/leave/services/annual-leave-rollover-rules.js';

const carry = (carriedIn: number, accrued: number, used: number, canCarryForward = true) =>
  calculateCarryForward({ carriedIn, accrued, used, canCarryForward });

const confirmedEmployee: YearEndEmployeeFacts = {
  contractType: 'FDC',
  hiringStatus: 'employed',
  employeeStatus: 'active',
  confirmedAt: '2024-01-01',
};

test('the spec table: 0 carried, 18 accrued, 10 used carries 6 and forfeits 2', () => {
  assert.deepEqual(carry(0, 18, 10), { yearEndBalance: 8, carried: 6, forfeited: 2 });
});

test('the spec table: 0 carried, 18 accrued, 14 used carries 4 and forfeits nothing', () => {
  assert.deepEqual(carry(0, 18, 14), { yearEndBalance: 4, carried: 4, forfeited: 0 });
});

test('the spec table: a July joiner accruing 9 days with 5 used carries 4', () => {
  assert.deepEqual(carry(0, 9, 5), { yearEndBalance: 4, carried: 4, forfeited: 0 });
});

test('the spec table: 6 carried in, 18 accrued, 20 used carries 4', () => {
  assert.deepEqual(carry(6, 18, 20), { yearEndBalance: 4, carried: 4, forfeited: 0 });
});

test('the spec table: an exactly used-up year carries nothing', () => {
  assert.deepEqual(carry(0, 18, 18), { yearEndBalance: 0, carried: 0, forfeited: 0 });
});

test('the spec table: 4.5 accrued and nothing used carries the full 4.5', () => {
  assert.deepEqual(carry(0, 4.5, 0), { yearEndBalance: 4.5, carried: 4.5, forfeited: 0 });
});

test('an overdrawn year clamps the balance at zero instead of carrying a negative', () => {
  assert.deepEqual(carry(0, 18, 25), { yearEndBalance: -7, carried: 0, forfeited: 0 });
});

test('the carry cap is six days whatever the surplus', () => {
  assert.equal(carry(0, 18, 0).carried, AL_CARRY_FORWARD_CAP);
});

test('an employee who cannot carry forfeits the whole positive balance', () => {
  assert.deepEqual(carry(0, 18, 4, false), { yearEndBalance: 14, carried: 0, forfeited: 14 });
});

test('an ineligible employee with a negative balance forfeits nothing', () => {
  assert.deepEqual(carry(0, 18, 22, false), { yearEndBalance: -4, carried: 0, forfeited: 0 });
});

test('re-running the same year end yields the same result', () => {
  assert.deepEqual(carry(0, 18, 10), carry(0, 18, 10));
});

test('non-finite inputs are treated as zero rather than poisoning the balance', () => {
  assert.deepEqual(carry(Number.NaN, 18, 10), { yearEndBalance: 8, carried: 6, forfeited: 2 });
});

test('half days survive the round trip without float drift', () => {
  assert.equal(roundDays(4.5 + 18 - 20), 2.5);
  assert.equal(roundDays(0.1 + 0.2), 0.3);
});

test('a multi-day request crossing 31 December splits by date, not by whole request', () => {
  const crossing = { start_date: '2026-12-30', end_date: '2027-01-02', days: 4 };
  assert.equal(leaveDaysInsideYear(crossing, 2026), 2);
  assert.equal(leaveDaysInsideYear(crossing, 2027), 2);
});

test('a request wholly inside the year counts in full', () => {
  assert.equal(leaveDaysInsideYear({ start_date: '2026-03-01', end_date: '2026-03-05', days: 5 }, 2026), 5);
});

test('a half-day request inside the year keeps its fraction', () => {
  assert.equal(leaveDaysInsideYear({ start_date: '2026-06-02', end_date: '2026-06-02', days: 0.5 }, 2026), 0.5);
});

test('a request outside the year counts nothing', () => {
  assert.equal(leaveDaysInsideYear({ start_date: '2025-03-01', end_date: '2025-03-05', days: 5 }, 2026), 0);
});

test('prorate brackets match the published policy', () => {
  assert.equal(proratedMonthDays(14), 0);
  assert.equal(proratedMonthDays(15), 1);
  assert.equal(proratedMonthDays(20), 1);
  assert.equal(proratedMonthDays(21), 1.5);
});

test('a confirmed employee with a full year accrues 18 days', () => {
  const accrual = calculateAnnualLeaveAccrual({
    year: 2026,
    joinDate: '2024-01-01',
    contractType: 'FDC',
    confirmedAt: '2024-01-01',
    asOf: '2026-12-31',
  });
  assert.equal(accrual.days, 18);
});

test('an intern contract accrues nothing', () => {
  const accrual = calculateAnnualLeaveAccrual({
    year: 2026,
    joinDate: '2026-01-01',
    contractType: 'Internship',
    confirmedAt: '2026-01-01',
    asOf: '2026-12-31',
  });
  assert.equal(accrual.eligible, false);
  assert.equal(accrual.days, 0);
});

test('an employee still on probation at year end is skipped, not carried', () => {
  assert.equal(
    carryForwardSkipReason({ ...confirmedEmployee, hiringStatus: 'probation', confirmedAt: null }, 2026),
    'still-on-probation',
  );
});

test('confirmation after the year end counts as still on probation for that year', () => {
  assert.equal(
    carryForwardSkipReason({ ...confirmedEmployee, confirmedAt: '2027-02-01' }, 2026),
    'still-on-probation',
  );
});

test('an employee active and confirmed at year end may carry', () => {
  assert.equal(carryForwardSkipReason(confirmedEmployee, 2026), null);
});

test('an employee who exited on 31 December may not carry', () => {
  assert.equal(
    carryForwardSkipReason({ ...confirmedEmployee, lastWorkingDay: '2026-12-31' }, 2026),
    'exited-on-or-before-year-end',
  );
});

test('an employee who exits in the new year still carried at the previous year end', () => {
  assert.equal(carryForwardSkipReason({ ...confirmedEmployee, lastWorkingDay: '2027-01-15' }, 2026), null);
});

test('a soft-deleted employee is skipped', () => {
  assert.equal(carryForwardSkipReason({ ...confirmedEmployee, deletedAt: '2026-05-01' }, 2026), 'deleted');
});

test('an onboarding employee is not treated as accruing', () => {
  assert.equal(carryForwardSkipReason({ ...confirmedEmployee, employeeStatus: 'onboarding' }, 2026), 'not-active');
});

test('probation back-fill splits months by year and caps only the previous year', () => {
  const split = splitProbationBackfill({
    fromYear: 2025,
    toYear: 2026,
    joinDate: '2025-10-01',
    confirmedAt: '2026-03-01',
    contractType: 'FDC',
    previousYearUsed: 0,
  });
  assert.equal(split.previousYearAccrued, 4.5);
  assert.equal(split.carriedIntoCurrentYear, 4.5);
  assert.equal(split.forfeitedPreviousYear, 0);
  assert.ok(split.currentYearAccrued > 0);
});

test('a long probation back-fill forfeits the previous-year surplus above six', () => {
  const split = splitProbationBackfill({
    fromYear: 2025,
    toYear: 2026,
    joinDate: '2025-01-01',
    confirmedAt: '2026-10-01',
    contractType: 'FDC',
    previousYearUsed: 0,
  });
  assert.equal(split.previousYearAccrued, 18);
  assert.equal(split.carriedIntoCurrentYear, 6);
  assert.equal(split.forfeitedPreviousYear, 12);
});

test('previous-year leave already taken reduces what carries through back-fill', () => {
  const split = splitProbationBackfill({
    fromYear: 2025,
    toYear: 2026,
    joinDate: '2025-01-01',
    confirmedAt: '2026-10-01',
    contractType: 'FDC',
    previousYearUsed: 15,
  });
  assert.equal(split.previousYearAccrued, 18);
  assert.equal(split.carriedIntoCurrentYear, 3);
  assert.equal(split.forfeitedPreviousYear, 0);
});
