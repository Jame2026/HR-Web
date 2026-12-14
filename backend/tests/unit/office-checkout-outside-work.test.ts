import assert from 'node:assert/strict';
import test from 'node:test';
import { closeOutsideSession } from '../../modules/attendance/services/outside-checkout-session.js';
import type { DayContext } from '../../modules/attendance/services/web-attendance-rules.js';

function makeContext(): DayContext {
  return {
    employeeId: 'emp-1',
    date: '2026-12-14',
    settings: {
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
    },
    site: {
      name: 'UNI Building',
      latitude: 11.568,
      longitude: 104.891,
      geofence_radius_m: 100,
    } as DayContext['site'],
    assignedShift: null,
    shifts: [],
    templates: [],
  };
}

function makeTx() {
  let lastUpdate: Record<string, unknown> | null = null;
  const tx = {
    working_outside: {
      updateMany: async (args: Record<string, unknown>) => {
        lastUpdate = args;
        return { count: 1 };
      },
    },
  };
  return { tx: tx as any, getLastUpdate: () => lastUpdate };
}

test('closeOutsideSession closes active same-day outside work at the office geofence', async () => {
  const { tx, getLastUpdate } = makeTx();
  const now = new Date('2026-12-14T10:05:00.000Z');
  await closeOutsideSession(tx, {
    employeeId: 'emp-1',
    ctx: makeContext(),
    input: {
      latitude: 11.5681,
      longitude: 104.8911,
      accuracy: 150,
      timestamp: now.getTime() - 10_000,
      closeOutsideSession: true,
    },
    outside: undefined,
    activeOutside: {
      id: 'out-1',
      work_checked_in_at: new Date('2026-12-14T06:25:00.000Z'),
    },
    now,
  });

  const update = getLastUpdate() as { where: Record<string, unknown>; data: Record<string, unknown> };
  assert.equal(update.where.id, 'out-1');
  assert.equal(update.data.work_status, 'checked_out');
  assert.equal(update.data.status, 'done');
  assert.equal(update.data.work_check_out_address, 'UNI Building');
});

test('closeOutsideSession rejects office checkout outside the office geofence', async () => {
  const { tx } = makeTx();
  const now = new Date('2026-12-14T10:05:00.000Z');
  await assert.rejects(
    () =>
      closeOutsideSession(tx, {
        employeeId: 'emp-1',
        ctx: makeContext(),
        input: {
          latitude: 11.6,
          longitude: 104.95,
          accuracy: 25,
          timestamp: now.getTime(),
          closeOutsideSession: true,
        },
        outside: undefined,
        activeOutside: {
          id: 'out-1',
          work_checked_in_at: new Date('2026-12-14T06:25:00.000Z'),
        },
        now,
      }),
    /GEOOUT/,
  );
});
