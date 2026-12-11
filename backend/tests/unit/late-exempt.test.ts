import assert from 'node:assert/strict';
import test from 'node:test';

import { exemptLateness, exemptLatenessStatus, lateReasonRequired, reasonPolicyFor } from '../../modules/attendance/services/attendance-reason-policy.js';
import { lateCheckIn, shiftWindowFor } from '../../modules/attendance/services/shift-window.js';
import { settingsFromRows, type DayContext } from '../../modules/attendance/services/web-attendance-rules.js';

const EMPLOYEE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
/** 2026-12-09 is a Wednesday. */
const WEDNESDAY = '2026-12-09';

const at = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** An employee on their own 08:00 template schedule — the schedule the six already have. */
function ownSchedule(code = '0805'): DayContext {
  return {
    employeeId: EMPLOYEE,
    date: WEDNESDAY,
    settings: settingsFromRows([]),
    site: null,
    assignedShift: null,
    shifts: [],
    templates: [{
      status: 'Active', assigned_employee_ids: [EMPLOYEE],
      days: { mon: code, tue: code, wed: code, thu: code, fri: code, sat: code, sun: code },
    }],
  };
}

const verdict = (arrival: string, exempt: boolean) =>
  exemptLateness(lateCheckIn(shiftWindowFor(ownSchedule()), at(arrival)), exempt);

// --- the schedule itself is untouched --------------------------------------

test('an exempt employee keeps their own 08:00 shift', () => {
  const window = shiftWindowFor(ownSchedule());
  assert.equal(window.hasShift, true);
  assert.equal(window.source, 'template');
  assert.equal(window.startTime, '08:00');
  assert.equal(window.endTime, '17:00');
});

// --- exempt: never late, never asked, at any arrival time ------------------

test('exempt: 09:00 is not late and asks nothing', () => {
  const info = verdict('09:00', true);
  assert.equal(info.isLate, false);
  assert.equal(info.required, false);
  assert.equal(info.lateMinutes, 0);
  assert.equal(info.reason, null);
});

test('exempt: no arrival time between 06:00 and 14:00 is ever late', () => {
  for (let minute = at('06:00'); minute <= at('14:00'); minute += 1) {
    const info = exemptLateness(lateCheckIn(shiftWindowFor(ownSchedule()), minute), true);
    assert.equal(info.isLate, false, `flagged late at minute ${minute}`);
    assert.equal(info.required, false, `asked for a reason at minute ${minute}`);
    assert.equal(info.lateMinutes, 0, `late minutes recorded at minute ${minute}`);
    assert.equal(info.reason, null, `reason code set at minute ${minute}`);
  }
});

test('exempt: the record is written on time, with no late minutes', () => {
  const info = verdict('11:47', true);
  // self-attendance.service derives all three of these from the verdict.
  assert.equal(info.isLate ? 'late' : 'ontime', 'ontime');
  assert.equal(info.lateMinutes, 0);
  assert.equal(lateReasonRequired(reasonPolicyFor(null), info), false);
});

// --- not exempt: unchanged behaviour --------------------------------------

test('not exempt: 09:00 on an 08:00 shift is still late by 60', () => {
  const info = verdict('09:00', false);
  assert.equal(info.isLate, true);
  assert.equal(info.required, true);
  assert.equal(info.lateMinutes, 60);
  assert.equal(info.reason, 'LATE_REASON_REQUIRED');
  assert.equal(lateReasonRequired(reasonPolicyFor(null), info), true);
});

test('not exempt: inside grace is still clean, so the flag is unchanged either way', () => {
  assert.equal(verdict('08:14', false).isLate, false);
  assert.equal(verdict('08:15', false).isLate, true);
});

test('exemption clears the verdict without mutating the original', () => {
  const raw = lateCheckIn(shiftWindowFor(ownSchedule()), at('09:00'));
  const cleared = exemptLateness(raw, true);
  assert.equal(raw.isLate, true, 'the original verdict is left intact');
  assert.equal(raw.lateMinutes, 60);
  assert.equal(cleared.isLate, false);
  assert.notEqual(raw, cleared);
});

test('exemption keeps the shift start in the verdict for display', () => {
  const info = verdict('09:00', true);
  assert.equal(info.shiftStart, '08:00');
  assert.equal(info.graceMinutes, 15);
});

// --- the Working Outside check-in path uses the same exemption -------------

test('outside check-in: exempt clears the status and minutes', () => {
  const late = exemptLatenessStatus({ status: 'late', lateMinutes: 60 }, true);
  assert.equal(late.status, 'ontime');
  assert.equal(late.lateMinutes, 0);
});

test('outside check-in: not exempt is the very same object', () => {
  const raw = { status: 'late', lateMinutes: 60 };
  assert.equal(exemptLatenessStatus(raw, false), raw);
  assert.equal(raw.status, 'late');
});

test('outside check-in: an already on-time day is unchanged either way', () => {
  const raw = { status: 'ontime', lateMinutes: 0 };
  assert.equal(exemptLatenessStatus(raw, true).status, 'ontime');
  assert.equal(exemptLatenessStatus(raw, false).status, 'ontime');
});
