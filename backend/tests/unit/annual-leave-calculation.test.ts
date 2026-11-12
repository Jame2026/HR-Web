import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateAnnualLeave, calculateAnnualLeaveForShifts } from '../../modules/leave/services/annual-leave-calculation.js';

const weekday = { startMinute: 8 * 60, endMinute: 17 * 60, breaks: [{ startMinute: 12 * 60, endMinute: 13 * 60 }] };
const saturday = { startMinute: 8 * 60, endMinute: 12 * 60 };

test('annual leave uses eight working hours per day', () => {
  assert.equal(calculateAnnualLeave(weekday, { kind: 'daily' }).days, 1);
  assert.equal(calculateAnnualLeave(weekday, { kind: 'half' }).days, 0.5);
  for (const hours of [1, 2, 3, 4]) {
    const result = calculateAnnualLeave(weekday, { kind: 'hourly', startMinute: 480, endMinute: 480 + hours * 60 });
    assert.equal(result.days, hours / 8);
    assert.equal(7.5 - result.days, 7.5 - hours / 8);
  }
  assert.equal(calculateAnnualLeave(weekday, { kind: 'hourly', startMinute: 480, endMinute: 15 * 60 }).days, 0.75);
  assert.equal(calculateAnnualLeave(weekday, { kind: 'hourly', startMinute: 480, endMinute: 17 * 60 }).days, 1);
});

test('half and daily leave follow a four-hour Saturday or any other shift', () => {
  assert.equal(calculateAnnualLeave(saturday, { kind: 'daily' }).days, 0.5);
  assert.equal(calculateAnnualLeave(saturday, { kind: 'half' }).days, 0.25);
  assert.equal(calculateAnnualLeave(saturday, { kind: 'hourly', startMinute: 9 * 60, endMinute: 12 * 60 }).days, 0.375);
});

test('overnight shifts use the employee working interval', () => {
  const shift = { startMinute: 22 * 60, endMinute: 6 * 60 };
  assert.equal(calculateAnnualLeave(shift, { kind: 'daily' }).days, 1);
  assert.equal(calculateAnnualLeave(shift, { kind: 'hourly', startMinute: 23 * 60, endMinute: 60 }).days, 0.25);
  assert.throws(() => calculateAnnualLeave(shift, { kind: 'hourly', startMinute: 21 * 60, endMinute: 23 * 60 }), /within the shift/);
});

test('multiple scheduled working days accumulate without assuming weekends are off', () => {
  assert.equal(calculateAnnualLeaveForShifts([weekday, saturday, weekday], { kind: 'daily' }).days, 2.5);
  assert.equal(calculateAnnualLeaveForShifts([], { kind: 'daily' }).days, 0);
  assert.throws(() => calculateAnnualLeaveForShifts([weekday, saturday], { kind: 'half' }), /one scheduled shift/);
});
