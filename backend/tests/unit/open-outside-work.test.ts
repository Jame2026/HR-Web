import assert from 'node:assert/strict';
import test from 'node:test';
import { pickOpenOutsideWork, type OutsideWorkRow } from '../../modules/attendance/services/self-attendance-context.js';

const today = '2026-12-10';
const row = (over: Partial<OutsideWorkRow>): OutsideWorkRow => ({
  id: 'r', work_date: null, work_status: null, work_checked_in_at: null, created_at: new Date('2026-12-01T03:00:00Z'), ...over,
});

test('an active outside session blocks office attendance, even from an earlier day', () => {
  const active = row({ id: 'active', work_status: 'checked_in', work_date: new Date('2026-12-09T00:00:00Z') });
  assert.equal(pickOpenOutsideWork([active], today)?.id, 'active');
});

test("today's record blocks until it is checked out", () => {
  assert.equal(pickOpenOutsideWork([row({ id: 'pending', work_date: new Date(`${today}T00:00:00Z`) })], today)?.id, 'pending');
  assert.equal(pickOpenOutsideWork([row({ work_date: new Date(`${today}T00:00:00Z`), work_status: 'checked_out' })], today), null);
});

test('a record created today with no work date blocks like on web', () => {
  assert.equal(pickOpenOutsideWork([row({ id: 'new', created_at: new Date(`${today}T02:00:00Z`) })], today)?.id, 'new');
});

test('records for other days do not block', () => {
  assert.equal(pickOpenOutsideWork([row({ work_date: new Date('2026-12-11T00:00:00Z') })], today), null);
  assert.equal(pickOpenOutsideWork([], today), null);
});
