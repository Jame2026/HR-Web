import assert from 'node:assert/strict';
import test from 'node:test';

import {
  countLeaveDays,
  dateRange,
  expandLeaveDays,
  isHighlightedStatus,
  normalizeLeaveStatus,
  portionFor,
  todayInTimeZone,
  weekdayOf,
  workingHalves,
  type LeaveRequestLike,
} from '../../modules/leave/leave-calendar.js';

const request = (overrides: Partial<LeaveRequestLike> = {}): LeaveRequestLike => ({
  id: 'req-1',
  employee_id: 'emp-1',
  leave_type: 'annual',
  start_date: '2026-12-07',
  end_date: '2026-12-07',
  status: 'approved',
  period: 'daily',
  ...overrides,
});

// 2026-12-07 is a Monday.
test('a Monday is a full working day and Tuesday follows', () => {
  assert.equal(weekdayOf('2026-12-07'), 1);
  assert.equal(weekdayOf('2026-12-12'), 6); // Saturday
  assert.equal(weekdayOf('2026-12-13'), 0); // Sunday
  assert.deepEqual(workingHalves(1), { morning: true, afternoon: true });
});

test('approved annual leave over two working days yields two rows', () => {
  const days = expandLeaveDays(request({ start_date: '2026-12-07', end_date: '2026-12-08' }));
  assert.equal(days.length, 2);
  assert.deepEqual(days.map((d) => d.date), ['2026-12-07', '2026-12-08']);
  assert.ok(days.every((d) => d.portion === 'FULL'));
  assert.equal(countLeaveDays(request({ start_date: '2026-12-07', end_date: '2026-12-08' })), 2);
});

test('leave over a Sunday does not create a Sunday row', () => {
  // Fri 11th → Mon 14th spans the weekend.
  const days = expandLeaveDays(request({ start_date: '2026-12-11', end_date: '2026-12-14' }));
  assert.deepEqual(days.map((d) => d.date), ['2026-12-11', '2026-12-12', '2026-12-14']);
  assert.ok(!days.some((d) => d.date === '2026-12-13'), 'Sunday must not be a leave day');
});

test('a Saturday contributes half a day, so Fri→Mon counts 2.5 not 4', () => {
  const days = expandLeaveDays(request({ start_date: '2026-12-11', end_date: '2026-12-14' }));
  const saturday = days.find((d) => d.date === '2026-12-12');
  assert.ok(saturday, 'Saturday morning is a working half day, so it is a leave day');
  assert.equal(saturday.worksMorning, true);
  assert.equal(saturday.worksAfternoon, false, 'Saturday has no afternoon');
  // Fri 1 + Sat 0.5 + Mon 1 = 2.5. Sunday contributes nothing.
  assert.equal(countLeaveDays(request({ start_date: '2026-12-11', end_date: '2026-12-14' })), 2.5);
});

test('a template OFF day suppresses leave on that weekday', () => {
  const offSunday = expandLeaveDays(
    request({ start_date: '2026-12-13', end_date: '2026-12-13' }),
    () => 'OFF',
  );
  assert.equal(offSunday.length, 0);

  // A 7-day roster keeps Sunday as a working day.
  const workedSunday = expandLeaveDays(
    request({ start_date: '2026-12-13', end_date: '2026-12-13' }),
    () => '0705',
  );
  assert.equal(workedSunday.length, 1);
  assert.equal(workedSunday[0].portion, 'FULL');
});

test('a public holiday outranks leave', () => {
  const days = expandLeaveDays(
    request({ start_date: '2026-12-07', end_date: '2026-12-08' }),
    () => null,
    (ymd) => ymd === '2026-12-07',
  );
  assert.deepEqual(days.map((d) => d.date), ['2026-12-08']);
});

test('AM half day clears only the morning half', () => {
  const half = request({ period: 'half', start_minute: 480, end_minute: 720 });
  assert.equal(portionFor(half), 'AM');
  const [day] = expandLeaveDays(half);
  assert.equal(day.portion, 'AM');
  assert.equal(day.worksMorning, false, 'the morning is not worked');
  assert.equal(day.worksAfternoon, true, 'late/early rules still apply to the afternoon');
  assert.equal(countLeaveDays(half), 0.5);
});

test('PM half day clears only the afternoon half', () => {
  const half = request({ period: 'half', start_minute: 780, end_minute: 1020 });
  assert.equal(portionFor(half), 'PM');
  const [day] = expandLeaveDays(half);
  assert.equal(day.worksMorning, true);
  assert.equal(day.worksAfternoon, false);
});

test('an AM half day on a Saturday afternoon is dropped, not double counted', () => {
  // Saturday afternoon is already free, so an AM-only request is the whole Saturday.
  const [day] = expandLeaveDays(request({ start_date: '2026-12-12', end_date: '2026-12-12', period: 'half', start_minute: 480, end_minute: 720 }));
  assert.equal(day.date, '2026-12-12');
  assert.equal(day.worksMorning, false);
  assert.equal(day.worksAfternoon, false, 'Saturday has no afternoon to work');
});

test('pending highlights, cancelled and rejected do not', () => {
  assert.equal(isHighlightedStatus('pending'), true);
  assert.equal(isHighlightedStatus('approved'), true);
  assert.equal(isHighlightedStatus('PENDING'), true);
  assert.equal(isHighlightedStatus('cancelled'), false);
  assert.equal(isHighlightedStatus('rejected'), false);
  assert.equal(isHighlightedStatus(''), false);
  assert.equal(normalizeLeaveStatus('APPROVED'), 'approved');
  assert.equal(normalizeLeaveStatus('canceled'), 'cancelled');
  assert.equal(normalizeLeaveStatus('nonsense'), null);

  // A cancelled request must vanish from the calendar entirely.
  assert.deepEqual(expandLeaveDays(request({ status: 'cancelled' })), []);
  assert.deepEqual(expandLeaveDays(request({ status: 'rejected' })), []);
  assert.equal(expandLeaveDays(request({ status: 'pending' })).length, 1);
});

test('an inverted or malformed range yields nothing instead of looping', () => {
  assert.deepEqual(dateRange('2026-12-08', '2026-12-07'), []);
  assert.deepEqual(expandLeaveDays(request({ start_date: '2026-12-08', end_date: '2026-12-07' })), []);
  assert.deepEqual(dateRange('', ''), []);
  // A corrupt far-future end date is capped, not followed forever.
  assert.ok(dateRange('2026-01-01', '2035-01-01').length <= 400);
});

test('today is resolved in the company timezone, not UTC', () => {
  // 2026-12-09T18:30Z is already the 10th in Phnom Penh (UTC+7).
  const at = new Date('2026-12-09T18:30:00.000Z');
  assert.equal(todayInTimeZone('Asia/Phnom_Penh', at), '2026-12-10');
  assert.equal(todayInTimeZone('UTC', at), '2026-12-09');
});
