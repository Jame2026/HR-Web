import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { parseAttendanceNote } from '../src/features/self-service/components/attendance/attendanceNote.ts';
import { attendanceRowBadges } from '../src/features/attendance-scheduling/attendance-logs/utils/attendanceRowBadges.ts';

const source = fs.readFileSync(new URL('../src/features/attendance-scheduling/attendance-logs/utils/attendancePunchReasons.ts', import.meta.url), 'utf8');
const sandbox = { exports: {}, require: () => ({ parseAttendanceNote }) };
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, sandbox);
const reasons = (notes) => JSON.parse(JSON.stringify(sandbox.exports.attendancePunchReasons(notes)));

test('hover reasons separate the latest correction remarks and omit audit identity', () => {
  assert.deepEqual(reasons('[Time Request] Approved by admin | Reason: (Clock In: Traffic\nClock Out: Forgot punch)'), { clockIn: 'Traffic', clockOut: 'Forgot punch' });
  assert.deepEqual(reasons('[Time Request] Approved by old | Reason: Old | [Time Request] Approved by new | Reason: Clock Out: Missed out'), { clockIn: 'Old', clockOut: 'Missed out' });
  assert.deepEqual(reasons('Late check-in reason: Traffic'), { clockIn: 'Traffic', clockOut: '' });
  assert.deepEqual(reasons(null), { clockIn: '', clockOut: '' });
});

test('late minutes and missing checkout appear together, including today', () => {
  const input = { status: 'late', date: '2026-12-11', todayYMD: '2026-12-11', hasClockIn: true, hasClockOut: false, isHoliday: false, isSunday: false, isSaturday: false, isOffScheduled: false, totalShiftHours: 8, isLate: true, lateMinutes: 22, isEarlyLeave: false, clockOutMin: null, scheduledEndMin: 1020, storedEarlyMinutes: 0 };
  assert.deepEqual(attendanceRowBadges(input).map((badge) => badge.label), ['Late: 22 min', 'Error: No Clock Out']);
  assert.deepEqual(attendanceRowBadges({ ...input, hasClockOut: true }).map((badge) => badge.label), ['Late: 22 min']);
  assert.deepEqual(attendanceRowBadges({ ...input, isLate: false }).map((badge) => badge.label), ['Error: No Clock Out']);
});

const requestedPunches = (notes) => JSON.parse(JSON.stringify(sandbox.exports.attendanceRequestedPunches(notes)));
test('only corrected punches are highlighted, even with empty remarks', () => {
  assert.deepEqual(requestedPunches('[Time Request] Approved by HR | Punches: out | Reason: '), { clockIn: false, clockOut: true });
  assert.deepEqual(requestedPunches('[Time Request] Approved by HR | Punches: in | Reason: '), { clockIn: true, clockOut: false });
  assert.deepEqual(requestedPunches('[Time Request] Approved by HR | Punches: both | Reason: '), { clockIn: true, clockOut: true });
  assert.deepEqual(requestedPunches('[Time Request] Approved by HR | Punches: none | Reason: Clock In: note'), { clockIn: false, clockOut: false });
  assert.deepEqual(requestedPunches('[Time Request] Approved by HR | Reason: Clock Out: Forgot scan out'), { clockIn: false, clockOut: true });
  assert.deepEqual(requestedPunches('[Time Request] Approved by HR | Punches: in | Reason: A | [Time Request] Approved by HR | Punches: out | Reason: B'), { clockIn: true, clockOut: true });
  assert.deepEqual(requestedPunches(null), { clockIn: false, clockOut: false });
});

test('a later checkout correction preserves the previously entered check-in hover remark', () => {
  const history = '[Time Request] Approved by HR | Punches: in | Reason: Clock In: Traffic | [Time Request] Approved by HR | Punches: out | Reason: Clock Out: Forgot scan out';
  assert.deepEqual(reasons(history), { clockIn: 'Traffic', clockOut: 'Forgot scan out' });
  assert.deepEqual(reasons(history + ' | [Time Request] Approved by HR | Punches: out | Reason: '), { clockIn: 'Traffic', clockOut: '' });
});
