import assert from 'node:assert/strict';
import test from 'node:test';
import { getRequestedCheckInStatus, getRequestedCheckInPreview } from '../src/features/attendance-scheduling/attendance-logs/components/time-requests/timeRequestViewUtils.ts';

const schedule = { startTime: '08:00', endTime: '17:00', lateGrace: 5, isOff: false, overnight: false };
const status = (time, overrides = {}) => getRequestedCheckInStatus({ newClockIn: time, resolvedSchedule: { ...schedule, ...overrides } });

test('late duration uses the configured from-start or after-grace rule', () => {
  const preview = (time, overrides = {}) => getRequestedCheckInPreview({ newClockIn: time, resolvedSchedule: { ...schedule, ...overrides } });
  assert.deepEqual(preview('08:02', { lateGrace: 0 }), { status: 'Late', lateMinutes: 2 });
  assert.deepEqual(preview('08:07'), { status: 'Late', lateMinutes: 7 });
  assert.deepEqual(preview('08:07', { lateCountMode: 'after_grace' }), { status: 'Late', lateMinutes: 2 });
  assert.deepEqual(preview('08:05'), { status: 'Present', lateMinutes: 0 });
  assert.deepEqual(preview('00:15', { startTime: '22:00', overnight: true }), { status: 'Late', lateMinutes: 135 });
});

test('requested check-in is present through the grace boundary and late after it', () => {
  assert.equal(status('07:55'), 'Present');
  assert.equal(status('08:00'), 'Present');
  assert.equal(status('08:05'), 'Present');
  assert.equal(status('08:06'), 'Late');
});

test('overnight check-ins use the shift day timeline', () => {
  const overnight = { startTime: '22:00', endTime: '06:00', overnight: true };
  assert.equal(status('21:55', overnight), 'Present');
  assert.equal(status('22:05', overnight), 'Present');
  assert.equal(status('00:15', overnight), 'Late');
});

test('missing punches, unavailable schedules and off days have no punctuality badge', () => {
  assert.equal(status(''), null);
  assert.equal(status('08:00', { isOff: true }), null);
  assert.equal(getRequestedCheckInStatus({ newClockIn: '08:00' }), null);
});
