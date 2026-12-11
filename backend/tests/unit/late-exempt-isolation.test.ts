import assert from 'node:assert/strict';
import test from 'node:test';

import { exemptLateness } from '../../modules/attendance/services/attendance-reason-policy.js';
import { lateCheckIn, shiftWindowFor } from '../../modules/attendance/services/shift-window.js';
import { settingsFromRows, type DayContext } from '../../modules/attendance/services/web-attendance-rules.js';

/** 2026-12-09 is a Wednesday. */
const WEDNESDAY = '2026-12-09';

const at = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/**
 * A population on the SAME 08:00 template schedule, split into exempted and not.
 * Synthetic ids on purpose: the real employee ids stay out of version control.
 */
const EXEMPT = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6'].map((n) => `aaaaaaaa-aaaa-4aaa-8aaa-00000000000${n.slice(1)}`);
const ORDINARY = ['o1', 'o2', 'o3', 'o4'].map((n) => `bbbbbbbb-bbbb-4bbb-8bbb-00000000000${n.slice(1)}`);

function dayFor(employeeId: string): DayContext {
  const code = '0805';
  return {
    employeeId,
    date: WEDNESDAY,
    settings: settingsFromRows([]),
    site: null,
    assignedShift: null,
    shifts: [],
    templates: [{
      status: 'Active',
      assigned_employee_ids: [...EXEMPT, ...ORDINARY],
      days: { mon: code, tue: code, wed: code, thu: code, fri: code, sat: code, sun: code },
    }],
  };
}

/** Mirrors the service: one verdict, cleared only for the exempt employee. */
function verdictFor(employeeId: string, arrival: string, exemptIds: string[]) {
  const window = shiftWindowFor(dayFor(employeeId));
  return exemptLateness(lateCheckIn(window, at(arrival)), exemptIds.includes(employeeId));
}

test('all ten share one 08:00 schedule, so the shift is not what differs', () => {
  for (const id of [...EXEMPT, ...ORDINARY]) {
    const window = shiftWindowFor(dayFor(id));
    assert.equal(window.startTime, '08:00', `${id} is not on the 08:00 shift`);
    assert.equal(window.graceMinutes, 15);
  }
});

test('at 09:00 the six are clean and nobody else is', () => {
  for (const id of EXEMPT) {
    const info = verdictFor(id, '09:00', EXEMPT);
    assert.equal(info.isLate, false, `${id} was flagged late`);
    assert.equal(info.required, false, `${id} was asked for a reason`);
    assert.equal(info.lateMinutes, 0);
  }
  for (const id of ORDINARY) {
    const info = verdictFor(id, '09:00', EXEMPT);
    assert.equal(info.isLate, true, `${id} lost its late flag`);
    assert.equal(info.required, true, `${id} stopped being asked for a reason`);
    assert.equal(info.lateMinutes, 60, `${id} lost its late minutes`);
  }
});

test('across the whole morning, only the six are ever cleared', () => {
  for (let minute = at('08:15'); minute <= at('13:00'); minute += 5) {
    for (const id of EXEMPT) {
      assert.equal(exemptLateness(lateCheckIn(shiftWindowFor(dayFor(id)), minute), true).isLate, false,
        `${id} flagged at minute ${minute}`);
    }
    for (const id of ORDINARY) {
      assert.equal(exemptLateness(lateCheckIn(shiftWindowFor(dayFor(id)), minute), false).isLate, true,
        `${id} not flagged at minute ${minute}`);
    }
  }
});

test('an ordinary employee inside grace is still clean, as before', () => {
  for (const id of ORDINARY) {
    assert.equal(verdictFor(id, '08:05', EXEMPT).isLate, false);
    assert.equal(verdictFor(id, '08:14', EXEMPT).isLate, false);
    assert.equal(verdictFor(id, '08:15', EXEMPT).isLate, true);
  }
});

// --- the non-exempt path is bit-for-bit the old behaviour -----------------

test('a non-exempt verdict is the very same object, not a copy', () => {
  const raw = lateCheckIn(shiftWindowFor(dayFor(ORDINARY[0])), at('09:30'));
  assert.equal(exemptLateness(raw, false), raw, 'the untouched path must return the original verdict');
});

test('a missing or null flag counts as not exempt', () => {
  const raw = lateCheckIn(shiftWindowFor(dayFor(ORDINARY[0])), at('09:30'));
  for (const falsy of [undefined, null, false, 0, '']) {
    const info = exemptLateness(raw, falsy as unknown as boolean);
    assert.equal(info.isLate, true, `flag ${JSON.stringify(falsy)} wrongly exempted`);
  }
});
