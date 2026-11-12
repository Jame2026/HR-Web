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

test('overnight leave excludes breaks across and after midnight', () => {
  const shift = {
    startMinute: 22 * 60, endMinute: 6 * 60,
    breaks: [{ startMinute: 23 * 60 + 30, endMinute: 30 }, { startMinute: 60, endMinute: 120 }],
  };
  assert.deepEqual(calculateAnnualLeave(shift, { kind: 'daily' }), { workingMinutes: 360, days: 0.75 });
  assert.deepEqual(calculateAnnualLeave(shift, { kind: 'hourly', startMinute: 23 * 60, endMinute: 3 * 60 }), { workingMinutes: 120, days: 0.25 });
  assert.deepEqual(calculateAnnualLeave(shift, { kind: 'hourly', startMinute: 30, endMinute: 150 }), { workingMinutes: 60, days: 0.125 });
});

test('overlapping and duplicate breaks are deducted only once', () => {
  const shift = {
    ...weekday,
    breaks: [
      ...weekday.breaks,
      { startMinute: 12 * 60 + 30, endMinute: 13 * 60 + 30 },
      ...weekday.breaks,
      { startMinute: 7 * 60, endMinute: 8 * 60 },
      { startMinute: 17 * 60, endMinute: 18 * 60 },
    ],
  };
  assert.deepEqual(calculateAnnualLeave(shift, { kind: 'daily' }), { workingMinutes: 450, days: 450 / 480 });
  assert.deepEqual(calculateAnnualLeave(shift, { kind: 'hourly', startMinute: 11 * 60, endMinute: 14 * 60 }), { workingMinutes: 90, days: 90 / 480 });
});

test('hourly leave must contain working time and remain within the shift', () => {
  assert.throws(() => calculateAnnualLeave(weekday, { kind: 'hourly', startMinute: 12 * 60, endMinute: 13 * 60 }), /Leave must include working time/);
  assert.throws(() => calculateAnnualLeave(weekday, { kind: 'hourly', startMinute: 8 * 60, endMinute: 8 * 60 }), /Invalid leave time/);
  assert.throws(() => calculateAnnualLeave(weekday, { kind: 'hourly', startMinute: 7 * 60, endMinute: 9 * 60 }), /within the shift/);
  assert.throws(() => calculateAnnualLeave(weekday, { kind: 'hourly', startMinute: 16 * 60, endMinute: 18 * 60 }), /within the shift/);
  const noWork = { ...weekday, breaks: [{ startMinute: 8 * 60, endMinute: 17 * 60 }] };
  assert.throws(() => calculateAnnualLeave(noWork, { kind: 'daily' }), /Shift has no working time/);
});

test('shift, break, and leave times must be integer minutes within a day', () => {
  for (const value of [-1, 1440, 1.5, NaN, Infinity]) {
    for (const field of ['startMinute', 'endMinute'] as const) {
      assert.throws(() => calculateAnnualLeave({ ...weekday, [field]: value }, { kind: 'daily' }), /Invalid shift time/);
      assert.throws(() => calculateAnnualLeave({ ...weekday, breaks: [{ startMinute: 720, endMinute: 780, [field]: value }] }, { kind: 'daily' }), /Invalid break time/);
      assert.throws(() => calculateAnnualLeave(weekday, { kind: 'hourly', startMinute: 480, endMinute: 540, [field]: value }), /Invalid leave time/);
    }
  }
});

test('equal shift times represent a full day without rounding half-leave minutes', () => {
  const fullDay = { startMinute: 480, endMinute: 480 };
  assert.deepEqual(calculateAnnualLeave(fullDay, { kind: 'daily' }), { workingMinutes: 1440, days: 3 });
  assert.deepEqual(calculateAnnualLeave(fullDay, { kind: 'hourly', startMinute: 1380, endMinute: 60 }), { workingMinutes: 120, days: 0.25 });
  assert.deepEqual(calculateAnnualLeave({ startMinute: 480, endMinute: 481 }, { kind: 'half' }), { workingMinutes: 0.5, days: 0.5 / 480 });
});
