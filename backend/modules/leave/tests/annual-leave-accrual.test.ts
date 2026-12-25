import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import {
  addServiceMonths,
  calculateEarnedAnnualLeave,
  completedServiceMonths,
  earnedAnnualLeaveInYear,
  isContractEligibleForAnnualLeave,
  prorateRemainingDays,
} from '../policies/annual-leave-accrual.js';
import { matchesLeaveType } from '../policies/leave-balance-math.js';
import { balanceAsOf } from '../policies/leave-balance-policy.js';
import { defaultLeaveTypePolicyConfig } from '../policies/leave-type-policy-config.js';
import { AnnualLeaveRolloverService } from '../services/annual-leave-rollover.service.js';
import type {
  AnnualLeaveRolloverRepository,
  CarryForwardWriteRow,
  EmployeeYearEndRow,
} from '../repositories/annual-leave-rollover.repository.js';

const iso = (date: string) => date.split('/').reverse().join('-');

describe('earned annual leave from the joining date', () => {
  const cases: Array<[string, string, number]> = [
    ['03/08/2026', '03/11/2026', 4.5],
    ['14/08/2026', '14/12/2026', 6],
    ['14/08/2026', '30/12/2026', 7],
    ['01/01/2026', '16/11/2026', 16],
    ['01/01/2026', '15/11/2026', 15],
    ['01/01/2026', '21/11/2026', 16],
    ['01/01/2026', '22/11/2026', 16.5],
    ['01/01/2026', '01/01/2027', 18],
  ];
  for (const [join, end, expected] of cases) {
    test(`${join} to ${end} earns ${expected}`, () => {
      assert.equal(calculateEarnedAnnualLeave(iso(join), iso(end)).days, expected);
    });
  }

  test('an end date before the joining date earns 0', () => {
    assert.equal(calculateEarnedAnnualLeave('2026-08-14', '2026-08-13').days, 0);
    assert.equal(calculateEarnedAnnualLeave('2026-08-14', '2025-12-31').days, 0);
  });

  test('joining on the 31st uses the last day of shorter months', () => {
    assert.equal(addServiceMonths('2026-01-31', 1), '2026-02-28');
    assert.equal(addServiceMonths('2028-01-31', 1), '2028-02-29');
    assert.equal(addServiceMonths('2026-01-31', 2), '2026-03-31');
    assert.equal(completedServiceMonths('2026-01-31', '2026-02-27'), 0);
    assert.equal(completedServiceMonths('2026-01-31', '2026-02-28'), 1);
    assert.equal(completedServiceMonths('2026-01-31', '2026-03-30'), 1);
    assert.equal(calculateEarnedAnnualLeave('2026-01-31', '2026-02-28').days, 1.5);
    assert.equal(calculateEarnedAnnualLeave('2026-01-31', '2026-04-30').days, 4.5);
  });

  test('remaining days follow the 15, 21 and 22 day limits', () => {
    assert.deepEqual([0, 15, 16, 21, 22, 31].map((days) => prorateRemainingDays(days)), [0, 0, 1, 1, 1.5, 1.5]);
  });

  test('database dates and text dates give the same result', () => {
    const fromDates = calculateEarnedAnnualLeave(new Date('2026-08-14T00:00:00.000Z'), new Date('2026-12-30T00:00:00.000Z'));
    assert.deepEqual(fromDates, calculateEarnedAnnualLeave('2026-08-14T00:00:00.000Z', '2026-12-30'));
  });

  test('internship contracts always earn annual leave', () => {
    assert.equal(isContractEligibleForAnnualLeave('Internship', ['Internship'], ['UDC']), true);
    assert.equal(isContractEligibleForAnnualLeave('2-YEAR FDC', ['FDC']), false);
  });
});

describe('leave year', () => {
  const inYear = (year: number, joinDate: string, asOf: string, exitDate?: string) =>
    earnedAnnualLeaveInYear({ year, joinDate, asOf, exitDate }).days;

  test('days left over count on any date while working', () => {
    const joined = '2026-08-03';
    assert.equal(inYear(2026, joined, '2026-12-02'), 6);
    assert.equal(inYear(2026, joined, '2026-12-03'), 6);
    assert.equal(inYear(2026, joined, '2026-12-17'), 6);
    assert.equal(inYear(2026, joined, '2026-12-18'), 7);
    assert.equal(inYear(2026, joined, '2026-12-23'), 7);
    assert.equal(inYear(2026, joined, '2026-12-24'), 7.5);
    assert.equal(inYear(2026, joined, '2026-12-25'), 7.5);
    assert.equal(inYear(2026, '2026-08-14', '2026-11-30'), 5.5);
  });

  test('days left over count on 31 December and on the last working day', () => {
    assert.equal(inYear(2026, '2026-08-14', '2026-12-31'), 7);
    assert.equal(inYear(2026, '2026-08-14', '2026-12-31', '2026-12-30'), 7);
    assert.equal(inYear(2026, '2026-01-01', '2026-11-16', '2026-11-16'), 16);
  });

  test('days counted at the year end are not earned again next year', () => {
    assert.equal(inYear(2027, '2026-08-14', '2027-01-03'), 0);
    assert.equal(inYear(2027, '2026-08-14', '2027-01-04'), 0.5);
    assert.equal(inYear(2027, '2026-08-14', '2027-01-14'), 0.5);
    assert.equal(inYear(2027, '2026-08-14', '2027-12-31'), 18);
  });

  test('every joining day earns 18 days in each later year', () => {
    for (let day = 0; day < 366; day += 1) {
      const joinDate = new Date(Date.UTC(2024, 0, 1 + day)).toISOString().slice(0, 10);
      const years = [2024, 2025, 2026].map((year) => inYear(year, joinDate, `${year}-12-31`));
      assert.deepEqual(years.slice(1), [18, 18], joinDate);
      assert.equal(years[0] + years[1] + years[2], calculateEarnedAnnualLeave(joinDate, '2026-12-31').days, joinDate);
    }
  });

  test('earned days never go down from one day to the next', () => {
    let previous = 0;
    for (let day = 0; day < 500; day += 1) {
      const date = new Date(Date.UTC(2026, 0, 31 + day)).toISOString().slice(0, 10);
      const year = Number(date.slice(0, 4));
      const total = (year > 2026 ? inYear(2026, '2026-01-31', '2026-12-31') : 0) + inYear(year, '2026-01-31', date);
      assert.ok(total >= previous, `${date}: ${total} < ${previous}`);
      previous = total;
    }
  });

  test('a request is checked against the leave earned when it starts', () => {
    const policy = { ...defaultLeaveTypePolicyConfig('AL'), balance_type: 'monthly' as const };
    assert.equal(balanceAsOf(policy, '2026-11-05'), '2026-11-05');
  });
});

test('only annual leave requests are deducted from annual leave', () => {
  const annual = { code: 'AL', name: 'Annual Leave' };
  for (const type of ['annual', 'AL', 'al', 'Annual Leave']) assert.equal(matchesLeaveType(type, annual, 'annual'), true, type);
  for (const type of ['special', 'Special Leave', 'sick', 'unpaid', 'personal', 'maternity']) {
    assert.equal(matchesLeaveType(type, annual, 'annual'), false, type);
  }
});

describe('running the year end twice', () => {
  const employee: EmployeeYearEndRow = {
    id: 'employee-1',
    first_name: 'Test',
    last_name: 'Employee',
    display_name: null,
    contract_type: '2-YEAR FDC',
    hiring_status: 'employed',
    status: 'active',
    join_date: new Date('2026-08-14T00:00:00.000Z'),
    start_date: null,
    al_confirmed_at: new Date('2026-08-14T00:00:00.000Z'),
    deleted_at: null,
    annual_leave_days: 18,
    last_working_day: null,
    used_days: 2,
    carried_in: null,
  };

  test('keeps one row with the same carried days', async () => {
    const saved = new Map<string, CarryForwardWriteRow>();
    const repository = {
      yearEndEmployees: async () => [employee],
      approvedDaysInYear: async () => [],
      accrualFacts: async () => [employee],
      saveAll: async (rows: CarryForwardWriteRow[]) => {
        for (const row of rows) saved.set(`${row.employeeId}:${row.fromYear}`, row);
      },
    } as unknown as AnnualLeaveRolloverRepository;
    const service = new AnnualLeaveRolloverService(repository);
    Object.assign(service, { loadAnnualPolicy: async () => defaultLeaveTypePolicyConfig('AL') });

    const first = await service.rolloverAnnualLeave(2026);
    const afterFirst = structuredClone([...saved]);
    const second = await service.rolloverAnnualLeave(2026);

    assert.equal(first.totalCarried, 5);
    assert.deepEqual(second, first);
    assert.deepEqual([...saved], afterFirst);
    assert.equal(saved.size, 1);
  });
});

const frontendCopy = new URL('../../../../frontend/src/features/leave-holidays/leave/utils/annualLeaveAccrual.ts', import.meta.url);

test('the frontend uses the same calculation file', { skip: !existsSync(frontendCopy) }, () => {
  const read = (url: URL) => readFileSync(url, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(read(frontendCopy), read(new URL('../policies/annual-leave-accrual.ts', import.meta.url)));
});
