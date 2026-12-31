import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayTimes, hoursWorked, type DayContext } from '../services/web-attendance-rules.js';

const settings = {
  workingDays: [1, 2, 3, 4, 5, 6], workStartTime: '08:00', workEndTime: '17:00', saturdayStartTime: '08:00', saturdayEndTime: '12:00',
  breakStartTime: '12:00', breakEndTime: '13:00', lateGraceMinutes: 15, earlyLeaveGraceMinutes: 15, timezone: 'Asia/Phnom_Penh',
};

function hoursFor(break_start: string | null, break_end: string | null) {
  const ctx: DayContext = {
    employeeId: 'e', date: '2026-01-05', settings, site: null, shifts: [], templates: [],
    assignedShift: { start_time: '08:00', end_time: '17:00', break_start, break_end },
  };
  const times = dayTimes(ctx);
  return hoursWorked(8 * 3600, 17 * 3600, times.breakStart, times.breakEnd);
}

test('an assigned shift counts its own break', () => {
  assert.equal(hoursFor('11:00:00', '11:30:00'), 8.5);
});

test('two equal times mean no break', () => {
  assert.equal(hoursFor('08:00:00', '08:00:00'), 9);
});

test('an assigned split shift does not pay its gap', () => {
  const ctx: DayContext = {
    employeeId: 'e', date: '2026-01-05', settings, site: null, shifts: [], templates: [],
    assignedShift: {
      start_time: '07:00', end_time: '22:30',
      notes: JSON.stringify({ time_table: [{ time_in: '07:00', time_out: '11:00' }, { time_in: '18:30', time_out: '22:30' }] }),
    },
  };
  assert.deepEqual([dayTimes(ctx).breakStart, dayTimes(ctx).breakEnd], ['11:00', '18:30']);
});

test('a break across midnight is deducted', () => {
  assert.equal(hoursWorked(22 * 3600, 30 * 3600, '23:30', '00:30'), 7);
});

test('a shift without a saved break keeps the company break', () => {
  assert.equal(hoursFor(null, null), 8);
});
