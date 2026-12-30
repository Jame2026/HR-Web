import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findClash, shiftEnd, timeError } from '../src/features/training-performance-meetings/meetings/components/book/availability.ts';

const booking = (status = 'approved', id = 'a') => ({ id, room_id: 'r', date: '2026-01-05', start_time: '12:00:00', end_time: '13:00:00', status });
const slot = (start, end, extra = {}) => ({ roomId: 'r', date: '2026-01-05', start, end, ...extra });

test('pending and approved bookings clash, others do not', () => {
  for (const status of ['approved', 'pending']) assert.ok(findClash([booking(status)], slot('12:30', '13:30')));
  for (const status of ['rejected', 'cancelled']) assert.equal(findClash([booking(status)], slot('12:30', '13:30')), undefined);
});

test('back-to-back, other rooms, other days and the edited booking are free', () => {
  const list = [booking()];
  assert.equal(findClash(list, slot('11:00', '12:00')), undefined);
  assert.equal(findClash(list, slot('13:00', '14:00')), undefined);
  assert.equal(findClash(list, slot('12:00', '13:00', { roomId: 'x' })), undefined);
  assert.equal(findClash(list, slot('12:00', '13:00', { date: '2026-01-06' })), undefined);
  assert.equal(findClash(list, slot('12:00', '13:00'), 'a'), undefined);
});

test('changing the start keeps the length', () => {
  assert.equal(shiftEnd('09:00', '10:30', '14:00'), '15:30');
  assert.equal(shiftEnd('', '', '14:00'), '15:00');
  assert.equal(shiftEnd('09:00', '10:00', '23:30'), '23:59');
});

test('invalid and past times are refused', () => {
  const now = { date: '2026-01-05', minutes: 600 };
  assert.equal(timeError(slot('10:00', '11:00'), now), null);
  assert.match(timeError(slot('09:59', '11:00'), now), /passed/);
  assert.match(timeError(slot('11:00', '11:00'), now), /after start/);
  assert.match(timeError(slot('', ''), now), /Choose/);
});
