import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { attendanceTiming } from '../src/features/attendance-scheduling/attendance-logs/utils/attendanceTiming.ts';
import { attendanceRowBadges } from '../src/features/attendance-scheduling/attendance-logs/utils/attendanceRowBadges.ts';

const base = { start: 480, end: 720, clockIn: 480, clockOut: 660, lateGrace: 5, earlyGrace: 0, status: 'ontime' };
test('API timestamps and 12-hour schedule labels parse onto the same minute timeline', () => {
  const source = fs.readFileSync(new URL('../src/features/attendance-scheduling/attendance-logs/constants.ts', import.meta.url), 'utf8');
  const functionSource = source.slice(source.indexOf('export function parseTimeToMinutes('), source.indexOf('export const initials'));
  const sandbox = { exports: {} };
  vm.runInNewContext(ts.transpileModule(functionSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, sandbox);
  const parse = sandbox.exports.parseTimeToMinutes;
  assert.equal(parse('1970-01-01T08:22:00.000Z'), 502);
  assert.equal(parse('1970-01-01T11:00:00.000Z'), 660);
  assert.equal(parse('12:00 PM'), 720);
  assert.equal(parse('11:00 PM'), 1380);
  assert.equal(parse('00:15:00'), 15);
  assert.equal(parse(null), null);
});
test('early checkout counts the difference from the schedule end', () => {
  const result = attendanceTiming(base);
  assert.equal(result.isLate, false);
  assert.equal(result.isEarlyLeave, true);
  assert.equal(result.earlyMinutes, 60);
  assert.equal(attendanceTiming({ ...base, clockOut: 1380 }).isEarlyLeave, false);
});
test('late check-in and early checkout can be counted together with grace rules', () => {
  const result = attendanceTiming({ ...base, clockIn: 487, lateCountMode: 'after_grace' });
  assert.equal(result.lateMinutes, 2);
  assert.equal(result.earlyMinutes, 60);
  assert.equal(attendanceTiming({ ...base, clockIn: 485 }).isLate, false);
  assert.equal(attendanceTiming({ ...base, clockOut: 715, earlyGrace: 5 }).isEarlyLeave, false);
});
test('overnight shifts normalize punch times before measuring differences', () => {
  const result = attendanceTiming({ ...base, start: 1320, end: 360, clockIn: 15, clockOut: 300 });
  assert.equal(result.lateMinutes, 135);
  assert.equal(result.earlyMinutes, 60);
  assert.equal(attendanceTiming({ ...base, start: 1320, end: 360, clockIn: 1320, clockOut: 360 }).isEarlyLeave, false);
});
test('actual schedule comparisons take priority over stale stored deviations', () => {
  const result = attendanceTiming({ ...base, clockOut: 720, storedEarly: 60, storedLate: 30, status: 'late' });
  assert.equal(result.isLate, false);
  assert.equal(result.isEarlyLeave, false);
  assert.equal(attendanceTiming({ ...base, isOff: true }).isEarlyLeave, false);
  assert.equal(attendanceTiming({ ...base, clockIn: null, clockOut: null }).isEarlyLeave, false);
});
test('status renders both measured minute counts', () => {
  const timing = attendanceTiming({ ...base, clockIn: 502 });
  const badges = attendanceRowBadges({ ...timing, status: 'late', date: '2026-12-12', todayYMD: '2026-12-12', hasClockIn: true, hasClockOut: true, isHoliday: false, isSunday: false, isSaturday: true, isOffScheduled: false, totalShiftHours: 4, storedEarlyMinutes: timing.earlyMinutes });
  assert.deepEqual(badges.map((badge) => badge.label), ['Late: 22 min', 'Early: 60 min']);
});

test('from-start mode counts the full delay once grace is exceeded', () => {
  assert.equal(attendanceTiming({ ...base, clockIn: 502, lateGrace: 15, lateCountMode: 'from_start' }).lateMinutes, 22);
  assert.equal(attendanceTiming({ ...base, clockIn: 495, lateGrace: 15, lateCountMode: 'from_start' }).isLate, false);
});

test('after-grace mode subtracts the configured grace period', () => {
  const input = { ...base, lateGrace: 15, lateCountMode: 'after_grace' };
  assert.equal(attendanceTiming({ ...input, clockIn: 497 }).lateMinutes, 2);
  assert.equal(attendanceTiming({ ...input, clockIn: 495 }).isLate, false);
  assert.equal(attendanceTiming({ ...input, clockIn: 496 }).lateMinutes, 1);
  assert.equal(attendanceTiming({ ...input, clockIn: 497, lateGrace: 10 }).lateMinutes, 7);
});

test('early checkout also subtracts its own grace and the badge uses the counted minutes', () => {
  const result = attendanceTiming({ ...base, clockOut: 703, earlyGrace: 15 });
  assert.equal(result.isEarlyLeave, true);
  assert.equal(result.earlyMinutes, 2);
  assert.equal(attendanceTiming({ ...base, clockOut: 705, earlyGrace: 15 }).isEarlyLeave, false);
  const badges = attendanceRowBadges({ ...result, status: 'ontime', date: '2026-12-12', todayYMD: '2026-12-12', hasClockIn: true, hasClockOut: true, isHoliday: false, isSunday: false, isSaturday: true, isOffScheduled: false, totalShiftHours: 4, storedEarlyMinutes: result.earlyMinutes });
  assert.deepEqual(badges.map((badge) => badge.label), ['Early: 2 min']);
});
