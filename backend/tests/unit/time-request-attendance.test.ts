import assert from 'node:assert/strict';
import test from 'node:test';
import type { Prisma, time_requests } from '@prisma/client';
import { syncTimeRequestAttendance } from '../../modules/attendance/services/time-request-attendance.js';
const at = (value: string) => new Date(`1970-01-01T${value}:00Z`);

function fixture(type: 'in' | 'out' | 'both', deleted = false) {
  let saved: any;
  let lockCount = 0;
  const existing = {
    clock_in: at('08:00'), clock_out: at('16:00'), hours_worked: 7, late_minutes: 0,
    break_out: at('12:00'), break_in: at('13:00'), work_location_id: null,
    deleted_at: deleted ? new Date() : null, notes: 'Original note',
  };
  const tx = {
    $executeRaw: async () => { lockCount++; },
    attendance_records: {
      findUnique: async () => existing,
      upsert: async ({ update }: any) => { saved = update; },
    },
    system_settings: { findMany: async () => [], findUnique: async () => null },
    employees: { findFirst: async () => ({ id: 'employee', default_work_location_id: null, branches: null, work_locations: null }) },
    shift_assignments: { findFirst: async () => null },
    shifts: { findMany: async () => [] },
    schedule_templates: { findMany: async () => [] },
  } as unknown as Prisma.TransactionClient;
  const request = {
    employee_id: 'employee', date: new Date('2026-12-09'), request_type: type,
    requested_time_in: type === 'out' ? null : at('10:00'), requested_time_out: type === 'in' ? null : at('17:00'), reason: 'Correction',
  } as time_requests;
  return { tx, request, saved: () => saved, locks: () => lockCount };
}

test('clock-in-only approval preserves clock-out and recalculates hours and lateness', async () => {
  const f = fixture('in');
  await syncTimeRequestAttendance(f.tx, f.request, 'Supervisor');
  const saved = f.saved();
  assert.equal(saved.clock_out.toISOString().slice(11, 16), '16:00');
  assert.equal(saved.hours_worked, 5);
  assert.equal(saved.late_minutes, 120);
  assert.equal(saved.status, 'late');
  assert.match(saved.notes, /Original note.*Approved by Supervisor/);
  assert.equal(f.locks(), 2);
});

test('clock-out-only approval preserves clock-in and clears early leave', async () => {
  const f = fixture('out');
  await syncTimeRequestAttendance(f.tx, f.request, 'Supervisor');
  assert.equal(f.saved().clock_in.toISOString().slice(11, 16), '08:00');
  assert.equal(f.saved().hours_worked, 8);
  assert.equal(f.saved().early_leave_minutes, 0);
});

test('deleted attendance is restored without reusing deleted punches', async () => {
  const f = fixture('out', true);
  await syncTimeRequestAttendance(f.tx, f.request, 'Supervisor');
  assert.equal(f.saved().deleted_at, null);
  assert.equal(f.saved().clock_in, null);
  assert.equal(f.saved().hours_worked, null);
  assert.equal(f.saved().break_out, null);
});

for (const type of ['in', 'out', 'both'] as const) {
  test(`approval records the corrected ${type} punches independently of remarks`, async () => {
    const f = fixture(type);
    f.request.reason = '';
    await syncTimeRequestAttendance(f.tx, f.request, 'Supervisor');
    assert.ok(f.saved().notes.includes(`| Punches: ${type} | Reason:`));
  });
}
test('selecting both punches only marks the value actually changed', async () => {
  const f = fixture('both');
  f.request.requested_time_in = at('08:00');
  await syncTimeRequestAttendance(f.tx, f.request, 'Supervisor');
  assert.match(f.saved().notes, /\| Punches: out \|/);
});
