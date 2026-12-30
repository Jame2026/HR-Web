import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  freeStart, hourRange, isPast, layoutBookings, matchesQuery, percentOf, zonedNow,
} from '../src/features/training-performance-meetings/meetings/components/day/dayLayout.ts';

const booking = (start_time, end_time, extra = {}) => ({
  id: start_time, room_id: 'r', title: 'Sync', booked_by: 'me', date: '2026-01-05', start_time, end_time, status: 'approved', ...extra,
});
const hours = { startTime: '08:00', endTime: '18:00', timezone: 'Asia/Phnom_Penh' };

test('hour range widens for outside bookings and ignores cancelled ones', () => {
  assert.deepEqual(hourRange(hours, []), { start: 480, end: 1080 });
  assert.deepEqual(hourRange(hours, [booking('06:30:00', '07:00'), booking('18:00', '19:15')]), { start: 360, end: 1200 });
  assert.deepEqual(hourRange(hours, [booking('05:00', '22:00', { status: 'cancelled' })]), { start: 480, end: 1080 });
  assert.equal(percentOf(780, { start: 480, end: 1080 }), 50);
});

test('overlapping requests get separate lanes; back-to-back share one', () => {
  assert.equal(layoutBookings([booking('09:00', '10:00'), booking('10:00', '11:00')]).lanes, 1);
  assert.equal(layoutBookings([booking('09:00', '10:00'), booking('09:30', '11:00')]).lanes, 2);
});

test('free start skips booked minutes', () => {
  assert.equal(freeStart(600, [booking('10:00', '10:30')]), 630);
  assert.equal(freeStart(600, [booking('09:00', '11:00')]), null);
  assert.equal(freeStart(600, [booking('10:30', '11:00')]), 600);
});

test('now and past times follow the company time zone', () => {
  const now = zonedNow('Asia/Phnom_Penh', new Date('2026-01-04T18:05:00Z'));
  assert.deepEqual(now, { date: '2026-01-05', minutes: 65 });
  assert.equal(isPast('2026-01-05', 60, now), true);
  assert.equal(isPast('2026-01-05', 120, now), false);
  assert.equal(isPast('2026-01-04', 1200, now), true);
});

test('query matches filter and searches title, room or host', () => {
  const room = { name: 'Lotus' };
  const item = booking('09:00', '10:00', { employees: { first_name: 'Dara', last_name: 'Sok' } });
  const q = (filter, search) => matchesQuery(item, room, { filter, search, myEmployeeId: 'me' });
  assert.equal(q('mine', 'lotus'), true);
  assert.equal(q('all', 'sok dara'), true);
  assert.equal(q('pending', ''), false);
  assert.equal(q('all', 'budget'), false);
});
