import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MIXED_LOCATION,
  OUTSIDE_LOCATION,
  syncSplitDayAttendance,
} from '../../modules/attendance/services/split-day-attendance.service.js';
import { zonedParts, type DayContext } from '../../modules/attendance/services/web-attendance-rules.js';

const settings = {
  workingDays: [1, 2, 3, 4, 5, 6],
  workStartTime: '08:00',
  workEndTime: '17:00',
  saturdayStartTime: '08:00',
  saturdayEndTime: '12:00',
  breakStartTime: '12:00',
  breakEndTime: '13:00',
  lateGraceMinutes: 15,
  earlyLeaveGraceMinutes: 15,
  timezone: 'Asia/Phnom_Penh',
};

function makeResolveDay() {
  return async (employeeId: string, now = new Date()) => {
    const clock = zonedParts(now, settings.timezone);
    const ctx: DayContext = {
      employeeId,
      date: clock.ymd,
      settings,
      site: null,
      assignedShift: null,
      shifts: [],
      templates: [],
    };
    return {
      ctx,
      assignmentRules: null,
      defaultWorkLocationId: 'loc-1',
      lateExempt: false,
      clock,
    };
  };
}

function makeTx(initialRow: Record<string, any> | null = null) {
  let row = initialRow ? { ...initialRow } : null;
  const tx = {
    $executeRaw: async () => 1,
    attendance_records: {
      findFirst: async () => (row ? { ...row } : null),
      upsert: async ({ create }: { create: Record<string, any> }) => {
        row = { id: 'att-1', ...create };
        return { ...row };
      },
      update: async ({ data }: { data: Record<string, any> }) => {
        row = { ...(row || { id: 'att-1' }), ...data };
        return { ...row };
      },
    },
  };
  return { tx: tx as any, getRow: () => row };
}

test('outside check-out finishes today attendance by default without demanding early_reason', async () => {
  const { tx, getRow } = makeTx();
  const resolveDay = makeResolveDay();
  const checkInAt = new Date('2026-12-14T01:07:00.000Z'); // 08:07 Phnom Penh
  const checkOutAt = new Date('2026-12-14T01:33:00.000Z'); // 08:33 Phnom Penh
  const session = {
    id: 'out-1',
    work_checked_in_at: checkInAt,
    work_lat: 11.56,
    work_lng: 104.89,
    work_accuracy_m: 12,
  };

  await syncSplitDayAttendance(
    tx,
    'emp-1',
    'check_in',
    { latitude: 11.56, longitude: 104.89, accuracy_m: 12 },
    session,
    checkInAt,
    undefined,
    resolveDay,
  );
  assert.equal(getRow()?.clock_in?.toISOString(), '1970-01-01T08:07:00.000Z');
  assert.equal(getRow()?.clock_out, null);

  const updated = await syncSplitDayAttendance(
    tx,
    'emp-1',
    'check_out',
    { latitude: 11.57, longitude: 104.9, accuracy_m: 15 },
    session,
    checkOutAt,
    undefined,
    resolveDay,
  );

  assert.equal(updated?.clock_out?.toISOString(), '1970-01-01T08:33:00.000Z');
  assert.equal(updated?.current_status, 'checked_out');
  assert.equal(updated?.hours_worked, 0.43);
  assert.equal(updated?.early_checkout_reason, null);
  assert.ok(updated?.notes?.includes(OUTSIDE_LOCATION));
  assert.ok(updated?.notes?.includes('[Checkout location] Outside'));
});

test('explicit finish_day: false keeps daily attendance open as mixed working status', async () => {
  const checkInAt = new Date('2026-12-14T01:07:00.000Z');
  const checkOutAt = new Date('2026-12-14T01:33:00.000Z');
  const { tx } = makeTx({
    id: 'att-1',
    clock_in: new Date('1970-01-01T08:07:00.000Z'),
    clock_out: null,
    notes: OUTSIDE_LOCATION,
    current_status: 'outside_work',
  });
  const resolveDay = makeResolveDay();

  const updated = await syncSplitDayAttendance(
    tx,
    'emp-1',
    'check_out',
    { latitude: 11.57, longitude: 104.9, finish_day: false },
    { id: 'out-2', work_checked_in_at: checkInAt },
    checkOutAt,
    undefined,
    resolveDay,
  );

  assert.equal(updated?.clock_out, null);
  assert.equal(updated?.current_status, 'working');
  assert.ok(updated?.notes?.includes(MIXED_LOCATION));
});

test('office check-in followed by outside check-in and check-out preserves office clock-in and finishes day', async () => {
  const outsideInAt = new Date('2026-12-14T03:00:00.000Z'); // 10:00 Phnom Penh
  const outsideOutAt = new Date('2026-12-14T04:30:00.000Z'); // 11:30 Phnom Penh
  const { tx } = makeTx({
    id: 'att-1',
    clock_in: new Date('1970-01-01T08:00:00.000Z'),
    clock_out: null,
    notes: null,
    current_status: 'working',
  });
  const resolveDay = makeResolveDay();
  const session = { id: 'out-3', work_checked_in_at: outsideInAt };

  await syncSplitDayAttendance(tx, 'emp-1', 'check_in', { latitude: 11.56, longitude: 104.89 }, session, outsideInAt, undefined, resolveDay);
  const finished = await syncSplitDayAttendance(tx, 'emp-1', 'check_out', { latitude: 11.57, longitude: 104.9 }, session, outsideOutAt, undefined, resolveDay);

  assert.equal(finished?.clock_in?.toISOString(), '1970-01-01T08:00:00.000Z');
  assert.equal(finished?.clock_out?.toISOString(), '1970-01-01T11:30:00.000Z');
  assert.equal(finished?.hours_worked, 3.5);
  assert.equal(finished?.current_status, 'checked_out');
  assert.ok(finished?.notes?.includes(MIXED_LOCATION));
  assert.ok(finished?.notes?.includes('[Checkout location] Outside'));
});

test('overnight or secondary outside checkout without finish_day: true does not fail or alter today', async () => {
  const resolveDay = makeResolveDay();
  const { tx } = makeTx({
    id: 'att-today',
    clock_in: new Date('1970-01-01T08:00:00.000Z'),
    clock_out: new Date('1970-01-01T17:00:00.000Z'),
    notes: '[Checkout location] Outside',
  });

  // Overnight session ends cleanly unless finish_day: true is explicitly forced.
  const overnightResult = await syncSplitDayAttendance(
    tx,
    'emp-1',
    'check_out',
    { latitude: 11.57, longitude: 104.9 },
    { id: 'old', work_checked_in_at: new Date('2026-12-13T01:07:00.000Z') },
    new Date('2026-12-14T01:33:00.000Z'),
    undefined,
    resolveDay,
  );
  assert.equal(overnightResult, null);

  // Secondary outside session ends cleanly when attendance is already checked out.
  const secondResult = await syncSplitDayAttendance(
    tx,
    'emp-1',
    'check_out',
    { latitude: 11.57, longitude: 104.9 },
    { id: 'out-second', work_checked_in_at: new Date('2026-12-14T01:07:00.000Z') },
    new Date('2026-12-14T02:00:00.000Z'),
    undefined,
    resolveDay,
  );
  assert.equal(secondResult, null);

  await assert.rejects(
    syncSplitDayAttendance(
      tx,
      'emp-1',
      'check_out',
      { latitude: 11.57, longitude: 104.9, finish_day: true },
      { id: 'old', work_checked_in_at: new Date('2026-12-13T01:07:00.000Z') },
      new Date('2026-12-14T01:33:00.000Z'),
      undefined,
      resolveDay,
    ),
    /another day/i,
  );

  await assert.rejects(
    syncSplitDayAttendance(
      tx,
      'emp-1',
      'check_out',
      { latitude: 11.57, longitude: 104.9, finish_day: true },
      { id: 'out-second', work_checked_in_at: new Date('2026-12-14T01:07:00.000Z') },
      new Date('2026-12-14T02:00:00.000Z'),
      undefined,
      resolveDay,
    ),
    /already checked out/i,
  );
});
