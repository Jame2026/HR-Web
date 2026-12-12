import assert from 'node:assert/strict';
import test from 'node:test';

import { lateCheckIn, shiftWindowFor } from '../../modules/attendance/services/shift-window.js';
import { settingsFromRows, type DayContext } from '../../modules/attendance/services/web-attendance-rules.js';

const EMPLOYEE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
/** 2026-12-09 is a Wednesday. */
const WEDNESDAY = '2026-12-09';

const at = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** An employee pointed at a shift row via employees.shift_id. */
function flex(start: string, end: string, grace?: number): DayContext {
  return {
    employeeId: EMPLOYEE,
    date: WEDNESDAY,
    settings: settingsFromRows([]),
    site: null,
    assignedShift: { start_time: start, end_time: end, late_grace_minutes: grace ?? null },
    shifts: [],
    templates: [],
  };
}

// --- a 09:00 assigned shift ------------------------------------------------

test('09:00 flex shift: a 09:00 check-in is not late and is asked nothing', () => {
  const info = lateCheckIn(shiftWindowFor(flex('09:00', '18:00')), at('09:00'));
  assert.equal(info.isLate, false);
  assert.equal(info.required, false);
  assert.equal(info.lateMinutes, 0);
  assert.equal(info.reason, null);
});

test('09:00 flex shift: 09:14 still inside the default 15 minute grace', () => {
  const info = lateCheckIn(shiftWindowFor(flex('09:00', '18:00')), at('09:14'));
  assert.equal(info.isLate, false);
  assert.equal(info.reason, null);
});

// --- an 08:00 shift with a widened grace -----------------------------------

test('08:00 shift with 90 minute grace: 09:00 is not late, no reason', () => {
  const window = shiftWindowFor(flex('08:00', '17:00', 90));
  assert.equal(window.graceMinutes, 90);
  const info = lateCheckIn(window, at('09:00'));
  assert.equal(info.isLate, false);
  assert.equal(info.required, false);
  assert.equal(info.lateMinutes, 0);
  assert.equal(info.reason, null);
});

test('08:00 shift with 90 minute grace: 09:30 reaches the boundary and is late', () => {
  const info = lateCheckIn(shiftWindowFor(flex('08:00', '17:00', 90)), at('09:30'));
  assert.equal(info.isLate, true);
  assert.equal(info.required, true);
  assert.equal(info.lateMinutes, 90);
  assert.equal(info.reason, 'LATE_REASON_REQUIRED');
});

// --- the flag and the prompt are one decision ------------------------------

test('isLate and required are never out of step, at any arrival minute', () => {
  const window = shiftWindowFor(flex('08:00', '17:00', 90));
  for (let minute = at('06:00'); minute <= at('12:00'); minute += 1) {
    const info = lateCheckIn(window, minute);
    assert.equal(info.isLate, info.required, `diverged at minute ${minute}`);
    assert.equal(info.reason === null, !info.required, `reason out of step at ${minute}`);
  }
});

// --- the exemption does not leak to anyone else ----------------------------

test('an ordinary 08:00 employee is still late at 09:00', () => {
  const ordinary: DayContext = { ...flex('08:00', '17:00'), assignedShift: null,
    templates: [{ status: 'Active', assigned_employee_ids: [EMPLOYEE],
      days: { mon: '0805', tue: '0805', wed: '0805', thu: '0805', fri: '0805', sat: '0805', sun: '0805' } }] };
  const info = lateCheckIn(shiftWindowFor(ordinary), at('09:00'));
  assert.equal(info.isLate, true);
  assert.equal(info.required, true);
  assert.equal(info.lateMinutes, 60);
});
