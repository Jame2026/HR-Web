import assert from 'node:assert/strict';
import test from 'node:test';
import type { Prisma } from '@prisma/client';
import { loadScheduleOverrides } from '../services/daily-overrides.js';
import { shiftWindowFor, lateCheckIn, earlyCheckOut } from '../services/shift-window.js';
import { dayTimes, settingsFromRows, type DayContext } from '../services/web-attendance-rules.js';
import { adjustmentSchedule } from '../../time-requests/services/time-request-calculation.js';

const date = '2026-12-21';
const original: DayContext = {
  employeeId: 'employee', date, settings: settingsFromRows([]), site: null, shifts: [],
  assignedShift: { start_time: '08:00', end_time: '17:00' },
  templates: [{ assigned_employee_ids: ['employee'], days: { mon: '0812' } }],
};

async function context(state: string, shift: object | null = null) {
  const db = {
    attendance_schedule_overrides: {
      findMany({ where }: { where: unknown }) {
        assert.deepEqual(where, { employee_id: original.employeeId, date: { gte: new Date(date), lte: new Date(date) } });
        return state === 'clear' ? [] : [{ state, date: new Date(date), shift }];
      },
    },
  } as unknown as Prisma.TransactionClient;
  const [override] = await loadScheduleOverrides(db, original.employeeId, date, date);
  return { ...original, override };
}

test('edited shift wins over assignment and template for punches and corrections', async () => {
  const ctx = await context('shift', {
    name: 'Later', required_hours: 7, late_grace_minutes: 5,
    time_table: [{ time_in: '08:00', time_out: '17:00' }],
    notes: JSON.stringify({ code: 'L', time_table: [
      { time_in: '10:00 AM', time_out: '02:00 PM' }, { time_in: '03:00 PM', time_out: '06:00 PM' },
    ] }),
  });
  const window = shiftWindowFor(ctx);
  assert.equal(window.startTime, '10:00');
  assert.equal(window.endTime, '18:00');
  assert.equal(ctx.override.totalShiftHours, 7);
  assert.equal(lateCheckIn(window, 605).required, false);
  assert.equal(lateCheckIn(window, 606).lateMinutes, 6);
  assert.equal(earlyCheckOut(window, 17 * 60).earlyMinutes, 60);
  assert.equal(dayTimes(ctx).breakStart, '14:00');
  assert.equal(adjustmentSchedule(ctx).breakEnd, '15:00');
});

test('off suppresses punch penalties and clear restores the original hours', async () => {
  const off = await context('off');
  assert.equal(dayTimes(off).workingDay, false);
  assert.equal(lateCheckIn(shiftWindowFor(off), 660).required, false);
  assert.equal(earlyCheckOut(shiftWindowFor(off), 660).required, false);
  assert.deepEqual(shiftWindowFor(await context('clear')), shiftWindowFor(original));
  assert.deepEqual(shiftWindowFor(await context('shift', { deleted_at: new Date() })), shiftWindowFor(original));
});

test('overnight override retains the following morning as its end', async () => {
  const window = shiftWindowFor(await context('shift', { name: 'Night', start_time: '21:00', end_time: '05:00' }));
  assert.equal(window.overnight, true);
  assert.equal(earlyCheckOut(window, 4 * 60).earlyMinutes, 60);
});
