import assert from 'node:assert/strict';
import test from 'node:test';

import {
  LATE_GRACE_MINUTES,
  clockLabel,
  earlyCheckOut,
  earlyReasonMessage,
  lateCheckIn,
  lateReasonMessage,
  shiftWindowFor,
} from '../../modules/attendance/services/shift-window.js';
import {
  settingsFromRows,
  type DayContext,
  type ShiftRow,
  type TemplateRow,
} from '../../modules/attendance/services/web-attendance-rules.js';

const EMPLOYEE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

/** 2026-12-09 is a Wednesday (dow = 3). */
const WEDNESDAY = '2026-12-09';

/** A template whose Wednesday entry is `code`. */
function template(code: string, assigned: string[] = [EMPLOYEE]): TemplateRow {
  return {
    status: 'Active',
    assigned_employee_ids: assigned,
    days: { mon: code, tue: code, wed: code, thu: code, fri: code, sat: code, sun: code },
  };
}

function context(options: {
  code?: string;
  assigned?: string[];
  shifts?: ShiftRow[];
  site?: DayContext['site'];
  assignedShift?: DayContext['assignedShift'];
} = {}): DayContext {
  return {
    employeeId: EMPLOYEE,
    date: WEDNESDAY,
    settings: settingsFromRows([]),
    site: options.site ?? null,
    assignedShift: options.assignedShift ?? null,
    shifts: options.shifts ?? [],
    templates: options.code === undefined ? [] : [template(options.code, options.assigned)],
  };
}

const at = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

// --- the shift comes from the employee's own template --------------------

test('an 8:00 template shift is understood from a four-digit code', () => {
  const window = shiftWindowFor(context({ code: '0805' }));
  assert.equal(window.hasShift, true);
  assert.equal(window.source, 'template');
  assert.equal(window.startTime, '08:00');
  assert.equal(window.endTime, '17:00');
});

test('a 9:00 template shift is understood, not assumed to be 8:00', () => {
  const window = shiftWindowFor(context({ code: '0906' }));
  assert.equal(window.startTime, '09:00');
  assert.equal(window.endTime, '18:00');
});

test('a 07:05 template shift keeps its own hours', () => {
  const window = shiftWindowFor(context({ code: '0705' }));
  assert.equal(window.startTime, '07:00');
  assert.equal(window.endTime, '17:00');
});

test('a template can name a shift row instead of a code', () => {
  const shift: ShiftRow = {
    id: 'shift-1', code: 'MORNING', time_table: [{ time_in: '07:30', time_out: '16:30' }],
  };
  const window = shiftWindowFor(context({ code: 'MORNING', shifts: [shift] }));
  assert.equal(window.startTime, '07:30');
  assert.equal(window.endTime, '16:30');
});

test('an OFF day has no shift, so no reason can be demanded', () => {
  const window = shiftWindowFor(context({ code: 'OFF' }));
  assert.equal(window.hasShift, false);
  assert.equal(window.isOff, true);
  assert.equal(lateCheckIn(window, at('11:00')).required, false);
  assert.equal(earlyCheckOut(window, at('09:00')).required, false);
});

test('an employee with no template gets no reason demand from the bare default', () => {
  // resolveDailySchedule returns the 08:00-17:00 placeholder with source 'default'.
  const window = shiftWindowFor(context());
  assert.equal(window.source, 'default');
  assert.equal(window.hasShift, false);
  assert.equal(lateCheckIn(window, at('10:30')).required, false);
});

test('a disabled template holds nobody, so its shift does not apply', () => {
  const disabled: TemplateRow = { ...template('0906'), status: 'Disabled' };
  const ctx: DayContext = { ...context(), templates: [disabled] };
  assert.equal(shiftWindowFor(ctx).hasShift, false);
});

// --- late check-in: reason from start + grace, inclusive ----------------

test('08:00 shift: 08:14 is within grace, 08:15 needs a reason', () => {
  const window = shiftWindowFor(context({ code: '0805' }));
  const before = lateCheckIn(window, at('08:14'));
  const boundary = lateCheckIn(window, at('08:15'));
  assert.equal(before.required, false);
  assert.equal(before.isLate, false);
  assert.equal(boundary.required, true, 'the grace boundary itself requires a reason');
  assert.equal(boundary.lateMinutes, LATE_GRACE_MINUTES);
});

test('08:00 shift: 08:16 is late by 16 minutes', () => {
  const window = shiftWindowFor(context({ code: '0805' }));
  const info = lateCheckIn(window, at('08:16'));
  assert.equal(info.required, true);
  assert.equal(info.lateMinutes, 16);
  assert.equal(info.shiftStart, '08:00');
  assert.equal(info.reason, 'LATE_REASON_REQUIRED');
  assert.equal(lateReasonMessage(info), 'You are 16 minutes late for your 8:00 AM shift. Please enter a reason.');
});

test('09:00 shift: 09:10 is fine, 09:15 needs a reason', () => {
  const window = shiftWindowFor(context({ code: '0906' }));
  assert.equal(lateCheckIn(window, at('09:10')).required, false);
  assert.equal(lateCheckIn(window, at('09:15')).required, true);
});

test('checking in early needs no reason', () => {
  const window = shiftWindowFor(context({ code: '0805' }));
  assert.equal(lateCheckIn(window, at('07:30')).required, false);
});

// --- early check-out: any minute before the end, no grace ---------------

test('08:00-17:00 shift: 16:59 needs a reason, 17:00 does not', () => {
  const window = shiftWindowFor(context({ code: '0805' }));
  const justBefore = earlyCheckOut(window, at('16:59'));
  const atEnd = earlyCheckOut(window, at('17:00'));
  assert.equal(justBefore.required, true);
  assert.equal(justBefore.earlyMinutes, 1);
  assert.equal(atEnd.required, false);
  assert.equal(atEnd.earlyMinutes, 0);
});

test('08:00-17:00 shift: 16:00 is one hour early', () => {
  const window = shiftWindowFor(context({ code: '0805' }));
  const info = earlyCheckOut(window, at('16:00'));
  assert.equal(info.earlyMinutes, 60);
  assert.equal(info.reason, 'EARLY_CHECKOUT_REASON_REQUIRED');
  assert.equal(earlyReasonMessage(info), 'You are 60 minutes early for your 5:00 PM shift end. Please enter a reason.');
});

test('09:00-18:00 shift: 17:30 needs a reason, 18:00 does not', () => {
  const window = shiftWindowFor(context({ code: '0906' }));
  assert.equal(earlyCheckOut(window, at('17:30')).required, true);
  assert.equal(earlyCheckOut(window, at('17:30')).earlyMinutes, 30);
  assert.equal(earlyCheckOut(window, at('18:00')).required, false);
});

// --- overnight shifts ---------------------------------------------------

test('an overnight shift ends after midnight without going negative', () => {
  // A template naming a 22:00-06:00 shift row.
  const night: ShiftRow = {
    id: 'night', code: 'NIGHT', time_table: [{ time_in: '10:00 PM', time_out: '06:00 AM' }],
  };
  const ctx = context({ code: 'NIGHT', shifts: [night] });
  const window = shiftWindowFor(ctx);
  assert.equal(window.overnight, true, '22:00 -> 06:00 must be read as crossing midnight');
  assert.equal(window.startMin, at('22:00'));
  assert.equal(window.endMin, at('06:00') + 24 * 60);

  // 01:00 is still the same shift, so it is 3 hours in and nowhere near checkout.
  const early = earlyCheckOut(window, at('01:00'));
  assert.equal(early.earlyMinutes, at('06:00') - at('01:00'));
  assert.equal(early.required, true);

  // 06:00 is the end: no reason.
  assert.equal(earlyCheckOut(window, at('06:00')).required, false);
});

test('an overnight shift still demands a late reason at its own start + grace', () => {
  const night: ShiftRow = {
    id: 'night', code: 'NIGHT', time_table: [{ time_in: '10:00 PM', time_out: '06:00 AM' }],
  };
  const window = shiftWindowFor(context({ code: 'NIGHT', shifts: [night] }));
  assert.equal(lateCheckIn(window, at('22:10')).required, false);
  assert.equal(lateCheckIn(window, at('22:15')).required, true);
  // Past midnight is well into the shift, so it is late.
  assert.equal(lateCheckIn(window, at('23:30')).required, true);
});

// --- the grace period is per shift, defaulting to 15 --------------------

test('a shift row can raise its own grace period', () => {
  const shift: ShiftRow = {
    id: 's1', code: 'FLEX', time_table: [{ time_in: '09:00', time_out: '18:00' }], late_grace_minutes: 30,
  };
  const window = shiftWindowFor(context({ code: 'FLEX', shifts: [shift] }));
  assert.equal(window.graceMinutes, 30);
  assert.equal(lateCheckIn(window, at('09:20')).required, false);
  assert.equal(lateCheckIn(window, at('09:30')).required, true);
});

test('the default grace is fifteen minutes', () => {
  assert.equal(LATE_GRACE_MINUTES, 15);
  assert.equal(shiftWindowFor(context({ code: '0805' })).graceMinutes, 15);
});

// --- message formatting ------------------------------------------------

test('clock labels read like the shift the employee was told', () => {
  assert.equal(clockLabel('08:00'), '8:00 AM');
  assert.equal(clockLabel('09:15'), '9:15 AM');
  assert.equal(clockLabel('17:00'), '5:00 PM');
  assert.equal(clockLabel('12:00'), '12:00 PM');
  assert.equal(clockLabel('00:30'), '12:30 AM');
  assert.equal(clockLabel(''), '');
});

test('a single minute is not pluralised', () => {
  const window = shiftWindowFor(context({ code: '0805' }));
  const info = earlyCheckOut(window, at('16:59'));
  assert.equal(earlyReasonMessage(info), 'You are 1 minute early for your 5:00 PM shift end. Please enter a reason.');
});
