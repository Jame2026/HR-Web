import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  barSegments, formatClock, formatDuration, hasOverlap, initialShiftValues, isNextDay, lateExample,
  toManagedShift, totalWorkMinutes, validateShift,
} from '../src/features/attendance-scheduling/attendance-logs/components/shifts-manager/shiftRules.ts';

const shiftWindow = (time_in, time_out) => ({ id: time_in, time_in, time_out });
const shiftValues = (windows, breakFrom, breakTo) => ({
  ...initialShiftValues(), windows, breakMode: breakFrom ? 'own' : 'none', breakFrom: breakFrom ?? '12:00', breakTo: breakTo ?? '13:00',
});
const total = (...args) => formatDuration(totalWorkMinutes(shiftValues(...args)));

test('day, night and split shifts total their work time', () => {
  assert.equal(total([shiftWindow('09:00', '18:00')], '12:00', '13:00'), '8h');
  assert.equal(total([shiftWindow('07:00', '16:00')], '11:00', '11:30'), '8h 30m');
  assert.equal(total([shiftWindow('08:00', '12:00')]), '4h');
  const night = shiftWindow('22:00', '06:00');
  assert.equal(total([night], '02:00', '02:30'), '7h 30m');
  assert.equal(isNextDay(night, night), true);
  assert.deepEqual(barSegments(night), [{ from: 1320, to: 1440 }, { from: 0, to: 360 }]);
  assert.equal(total([shiftWindow('07:00', '11:00'), shiftWindow('18:30', '22:30')], '12:00', '13:00'), '8h');
});

test('each shift saves its own break, including a definite "no break"', () => {
  const windows = [shiftWindow('08:00', '17:00')];
  const saved = (values) => {
    const { break_start, break_end } = toManagedShift(values, 'x');
    return [break_start, break_end];
  };
  assert.deepEqual(saved(shiftValues(windows, '11:00', '11:30')), ['11:00', '11:30']);
  assert.deepEqual(saved(shiftValues(windows)), ['08:00', '08:00']);
  assert.deepEqual(saved(shiftValues([shiftWindow('07:00', '11:00'), shiftWindow('18:30', '22:30')])), [null, null]);
  assert.equal(validateShift(shiftValues(windows, '17:00', '18:00')).breakTime, true);
});

test('saved breaks load back, and older shifts stay on the company break', () => {
  const stored = { time_table: [], start_time: '08:00:00', end_time: '17:00:00', total_work_hours: 8 };
  assert.equal(initialShiftValues({ ...stored, break_start: '08:00:00', break_end: '08:00:00' }).breakMode, 'none');
  const older = initialShiftValues(stored);
  assert.equal(older.breakMode, 'company');
  assert.equal(totalWorkMinutes(older), 480);
  assert.equal(toManagedShift(older, 'x').break_start, null);
});

test('overlap is found, including across midnight, but touching windows are allowed', () => {
  assert.equal(hasOverlap([shiftWindow('07:00', '23:00'), shiftWindow('18:30', '22:30')]), true);
  assert.equal(hasOverlap([shiftWindow('22:00', '06:00'), shiftWindow('05:00', '09:00')]), true);
  assert.equal(hasOverlap([shiftWindow('07:00', '11:00'), shiftWindow('11:00', '15:00')]), false);
});

test('late example follows the counting mode', () => {
  assert.equal(formatClock(lateExample(540, 15, 'from_start').arrival), '9:20 AM');
  assert.equal(lateExample(540, 15, 'from_start').countedMinutes, 20);
  assert.equal(lateExample(540, 15, 'after_grace').countedMinutes, 5);
});

test('zero work hours and missing fields are invalid', () => {
  assert.deepEqual(validateShift(shiftValues([shiftWindow('09:00', '10:00')], '09:00', '10:00')), {
    code: true, name: true, color: false, overlap: false, zeroHours: true, breakTime: false,
  });
});
