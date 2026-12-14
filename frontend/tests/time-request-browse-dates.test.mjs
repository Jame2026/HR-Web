import assert from 'node:assert/strict';
import test from 'node:test';
import { enumerateBrowseDates, getBrowsePresetRange } from '../src/features/attendance-scheduling/attendance-logs/components/time-requests/timeRequestBrowseDates.ts';

test('period presets resolve against the company date and Sunday week boundaries', () => {
  const today = '2026-12-11';
  assert.deepEqual(getBrowsePresetRange('today', today), { start: today, end: today });
  assert.deepEqual(getBrowsePresetRange('this_week', today), { start: '2026-12-06', end: '2026-12-12' });
  assert.deepEqual(getBrowsePresetRange('last_week', today), { start: '2026-11-29', end: '2026-12-05' });
  assert.deepEqual(getBrowsePresetRange('this_month', today), { start: '2026-12-01', end: '2026-12-31' });
  assert.deepEqual(getBrowsePresetRange('last_month', today), { start: '2026-11-01', end: '2026-11-30' });
  assert.equal(getBrowsePresetRange('custom_range', today), null);
});

test('month presets handle leap years and the previous calendar year', () => {
  assert.deepEqual(getBrowsePresetRange('last_month', '2027-01-31'), { start: '2026-12-01', end: '2026-12-31' });
  assert.deepEqual(getBrowsePresetRange('this_month', '2028-02-29'), { start: '2028-02-01', end: '2028-02-29' });
});

test('browse range includes both boundaries and keeps a single day selectable', () => {
  assert.deepEqual(enumerateBrowseDates('2026-12-11', '2026-12-13'), ['2026-12-11', '2026-12-12', '2026-12-13']);
  assert.deepEqual(enumerateBrowseDates('2026-12-11', '2026-12-11'), ['2026-12-11']);
});

test('browse range crosses month, year, leap day and daylight saving boundaries', () => {
  assert.deepEqual(enumerateBrowseDates('2026-12-31', '2027-01-01'), ['2026-12-31', '2027-01-01']);
  assert.deepEqual(enumerateBrowseDates('2028-02-28', '2028-03-01'), ['2028-02-28', '2028-02-29', '2028-03-01']);
  assert.deepEqual(enumerateBrowseDates('2026-03-07', '2026-03-09'), ['2026-03-07', '2026-03-08', '2026-03-09']);
});

test('invalid or reversed ranges produce no browse dates', () => {
  for (const [start, end] of [['', '2026-12-11'], ['2026-12-12', '2026-12-11'], ['2026-02-30', '2026-03-01'], ['invalid', '2026-12-11']]) {
    assert.deepEqual(enumerateBrowseDates(start, end), []);
  }
});
