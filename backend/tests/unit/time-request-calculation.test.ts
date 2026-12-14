import assert from 'node:assert/strict';
import test from 'node:test';
import { adjustmentSchedule, calculateAdjustedAttendance, type AdjustmentSchedule } from '../../modules/attendance/services/time-request-calculation.js';
import { settingsFromRows, type DayContext } from '../../modules/attendance/services/web-attendance-rules.js';

const at = (value: string) => new Date(`1970-01-01T${value}:00Z`);
const schedule: AdjustmentSchedule = {
  startTime: '08:00', endTime: '17:00', breakStart: '12:00', breakEnd: '13:00',
  lateGrace: 15, earlyGrace: 10, lateCountMode: 'from_start', isOff: false, overnight: false,
};
const ctx: DayContext = {
  employeeId: 'employee', date: '2026-12-09', settings: settingsFromRows([]), site: null,
  assignedShift: null, shifts: [], templates: [],
};

test('a full day deducts lunch and keeps seconds in worked hours', () => {
  const result = calculateAdjustedAttendance({ clock_in: at('08:00'), clock_out: at('17:00') }, schedule);
  assert.equal(result.hours_worked, 8);
  assert.equal(result.status, 'ontime');
});

test('merged clock-in correction recalculates hours and lateness', () => {
  const result = calculateAdjustedAttendance({ clock_in: at('10:00'), clock_out: at('17:00') }, schedule);
  assert.equal(result.hours_worked, 6);
  assert.equal(result.status, 'late');
  assert.equal(result.late_minutes, 120);
  assert.equal(result.is_late, true);
});

test('clock-out correction clears early-leave flags when leaving at shift end', () => {
  const result = calculateAdjustedAttendance({ clock_in: at('08:00'), clock_out: at('17:00') }, schedule);
  assert.equal(result.early_leave_minutes, 0);
  assert.equal(result.is_early_checkout, false);
});

test('uses actual lunch punches and clips breaks to the worked interval', () => {
  const result = calculateAdjustedAttendance({ clock_in: at('08:00'), clock_out: at('17:00'), break_out: at('11:30'), break_in: at('13:30') }, schedule);
  assert.equal(result.hours_worked, 7);
  assert.equal(calculateAdjustedAttendance({ clock_in: at('12:30'), clock_out: at('17:00') }, schedule).hours_worked, 4);
  assert.equal(calculateAdjustedAttendance({ clock_in: at('08:00'), clock_out: at('12:00') }, schedule).hours_worked, 4);
});

test('missing clock-in does not invent worked hours or mark attendance on time', () => {
  const result = calculateAdjustedAttendance({ clock_in: null, clock_out: at('17:00') }, schedule);
  assert.equal(result.hours_worked, null);
  assert.equal(result.status, 'absent');
});

test('uses the date-specific template and gives one-off assignments priority', () => {
  const templateCtx = { ...ctx, templates: [{ assigned_employee_ids: ['employee'], days: { wed: '0906' } }] };
  assert.equal(adjustmentSchedule(templateCtx).startTime, '09:00');
  assert.equal(calculateAdjustedAttendance({ clock_in: at('09:00'), clock_out: at('18:00') }, adjustmentSchedule(templateCtx)).late_minutes, 0);
  const assigned = adjustmentSchedule({ ...templateCtx, assignedShift: { start_time: '10:00', end_time: '19:00', late_grace_minutes: 5 } });
  assert.equal(assigned.startTime, '10:00');
  assert.equal(assigned.lateGrace, 5);
});

test('off days do not apply lateness or early leave', () => {
  const off = adjustmentSchedule({ ...ctx, templates: [{ assigned_employee_ids: ['employee'], days: { wed: 'OFF' } }] });
  const result = calculateAdjustedAttendance({ clock_in: at('10:00'), clock_out: at('16:00') }, off);
  assert.equal(off.isOff, true);
  assert.equal(result.late_minutes, 0);
  assert.equal(result.early_leave_minutes, 0);
});

test('custom system schedule and breaks are respected when no employee schedule exists', () => {
  const custom = adjustmentSchedule({ ...ctx, settings: settingsFromRows([
    { key: 'work_start_time', value: '09:30' }, { key: 'work_end_time', value: '18:30' },
    { key: 'break_start_time', value: '12:30' }, { key: 'break_end_time', value: '14:00' },
  ]) });
  assert.equal(custom.startTime, '09:30');
  assert.equal(custom.breakEnd, '14:00');
  assert.equal(calculateAdjustedAttendance({ clock_in: at('09:30'), clock_out: at('18:30') }, custom).hours_worked, 7.5);
});

test('overnight shifts deduct the overnight break and calculate lateness', () => {
  const night = { ...schedule, startTime: '22:00', endTime: '06:00', breakStart: '02:00', breakEnd: '02:30', overnight: true };
  const result = calculateAdjustedAttendance({ clock_in: at('22:30'), clock_out: at('06:00') }, night);
  assert.equal(result.hours_worked, 7);
  assert.equal(result.late_minutes, 30);
  assert.equal(result.early_leave_minutes, 0);
  assert.equal(calculateAdjustedAttendance({ clock_in: at('21:50'), clock_out: at('06:00') }, night).late_minutes, 0);
});

test('invalid reversed daytime punches are rejected', () => {
  assert.throws(() => calculateAdjustedAttendance({ clock_in: at('17:00'), clock_out: at('08:00') }, schedule), /Clock-out must be after/);
});

test('shift windows supply the template lunch interval', () => {
  const custom = adjustmentSchedule({ ...ctx, templates: [{ assigned_employee_ids: ['employee'], days: { wed: 'shift' } }], shifts: [
    { id: 'shift', time_table: [{ time_in: '09:00 AM', time_out: '12:30 PM' }, { time_in: '02:00 PM', time_out: '06:00 PM' }] },
  ] });
  assert.equal(custom.breakStart, '12:30');
  assert.equal(custom.breakEnd, '14:00');
});

test('late grace and after-grace counting use the resolved shift settings', () => {
  assert.equal(calculateAdjustedAttendance({ clock_in: at('08:10'), clock_out: at('17:00') }, schedule).late_minutes, 0);
  assert.equal(calculateAdjustedAttendance({ clock_in: at('08:20'), clock_out: at('17:00') }, { ...schedule, lateCountMode: 'after_grace' }).late_minutes, 5);
});

test('system weekend hours and working days apply without an employee template', () => {
  const settings = settingsFromRows([
    { key: 'working_days', value: '[0,1,2,3,4,5,6]' },
    { key: 'saturday_start_time', value: '09:00' }, { key: 'saturday_end_time', value: '14:00' },
  ]);
  assert.equal(adjustmentSchedule({ ...ctx, date: '2026-12-12', settings }).startTime, '09:00');
  assert.equal(adjustmentSchedule({ ...ctx, date: '2026-12-13', settings }).isOff, false);
  assert.equal(adjustmentSchedule({ ...ctx, date: '2026-12-13', settings, templates: [{ assigned_employee_ids: ['employee'], days: { sun: 'OFF' } }] }).isOff, true);
});

test('assigned shift uses lunch windows and count mode saved by the shift editor', () => {
  const assigned = adjustmentSchedule({ ...ctx, assignedShift: { start_time: '09:00', end_time: '18:00' } }, {
    notes: JSON.stringify({ time_table: [{ time_in: '09:00 AM', time_out: '12:30 PM' }, { time_in: '02:00 PM', time_out: '06:00 PM' }], late_count_mode: 'after_grace' }),
  });
  assert.equal(assigned.breakStart, '12:30');
  assert.equal(assigned.breakEnd, '14:00');
  assert.equal(assigned.lateCountMode, 'after_grace');
  assert.equal(calculateAdjustedAttendance({ clock_in: at('09:00'), clock_out: at('18:00') }, assigned).hours_worked, 7.5);
});
