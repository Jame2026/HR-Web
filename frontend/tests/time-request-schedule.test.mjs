import assert from 'node:assert/strict';
import test from 'node:test';
import { getShiftDetailsForDate } from '../src/features/attendance-scheduling/attendance-logs/components/time-requests/timeRequestViewUtils.ts';
const schedule = { startTime: '09:00', endTime: '18:00', breakStart: '12:00', breakEnd: '13:00', isOff: false, overnight: false };
test('request defaults use the resolved employee hours rather than weekday constants', () => {
  const details = getShiftDetailsForDate('2026-12-12', schedule);
  assert.equal(details.defaultIn, '09:00');
  assert.equal(details.defaultOut, '18:00');
  assert.equal(details.hours, 8);
});
test('off days and unavailable schedules leave requested times empty', () => {
  assert.equal(getShiftDetailsForDate('2026-12-09', { ...schedule, isOff: true }).defaultIn, '');
  assert.equal(getShiftDetailsForDate('2026-12-09').defaultOut, '');
});
test('overnight schedule displays its net hours', () => {
  assert.equal(getShiftDetailsForDate('2026-12-09', { ...schedule, startTime: '22:00', endTime: '06:00', breakStart: '02:00', breakEnd: '02:30', overnight: true }).hours, 7.5);
});
