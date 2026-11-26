import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prisma } from '../../../config/database.js';
import { checkIn, checkOut } from '../services/self-attendance.service.js';

test('web attendance accepts every calendar day and time without requiring late-arrival notes', async () => {
  const restores: (() => void)[] = [];
  const stub = (target: any, key: string, implementation: any) => {
    const original = target[key];
    target[key] = implementation;
    restores.push(() => { target[key] = original; });
  };
  let writes = 0;
  let existingForCheckout: any = null;
  const saved: any[] = [];
  const at = (time: string) => new Date(`2026-11-11T${time}:00+07:00`);
  stub(prisma.system_settings, 'findMany', async () => [
    { key: 'timezone', value: 'Asia/Phnom_Penh' },
    { key: 'late_grace_minutes', value: '15' },
    { key: 'working_days', value: '[1]' },
  ]);
  stub(prisma.system_settings, 'findUnique', async () => null);
  stub(prisma.employees, 'findFirst', async () => ({
    id: 'employee', default_work_location_id: null, work_locations: null,
    branches: {
      work_start_time: new Date('1970-01-01T08:00:00Z'),
      work_end_time: new Date('1970-01-01T17:00:00Z'), late_grace_minutes: 15,
    },
  }));
  stub(prisma.shift_assignments, 'findFirst', async () => null);
  stub(prisma.shifts, 'findMany', async () => []);
  stub(prisma.schedule_templates, 'findMany', async () => []);
  stub(prisma.tasks, 'findMany', async () => []);
  stub(prisma, '$transaction', async (run: any) => run({
    $executeRaw: async () => 0,
    working_outside: { findFirst: async () => null },
    attendance_records: {
      findFirst: async () => existingForCheckout,
      upsert: async ({ create }: any) => { writes++; saved.push(create); return create; },
      update: async ({ data }: any) => ({ ...existingForCheckout, ...data }),
    },
  }));
  try {
    const grace = await checkIn('employee', {}, at('08:15'));
    assert.equal(grace.record.status, 'ontime');
    assert.equal(grace.record.notes, null);
    const lateWithoutNotes = await checkIn('employee', {}, at('08:16'));
    assert.equal(lateWithoutNotes.record.status, 'late');
    assert.equal(lateWithoutNotes.record.notes, null);
    const late = await checkIn('employee', { notes: ' X ' }, at('08:16'));
    assert.equal(late.record.status, 'late');
    assert.equal(late.rawLateMinutes, 16);
    assert.equal(writes, 3);
    assert.equal(saved[2].notes, 'X', 'optional notes are accepted and trimmed');
    existingForCheckout = { ...late.record, id: 'attendance', notes: 'Late check-in reason: Traffic' };
    const earlyWithReason = await checkOut('employee', { earlyReason: ' Medical appointment ' }, at('16:59'));
    assert.equal(earlyWithReason.record.notes, 'Late check-in reason: Traffic\nEarly checkout reason: Medical appointment');
    assert.equal(earlyWithReason.earlyMinutes, 1, 'a reason is retained even one minute before shift end');
    existingForCheckout = null;
    // The holiday calendar and configured working days must not restrict scan eligibility.
    stub(prisma.holidays, 'findMany', async () => [{ date: new Date('2026-11-09T00:00:00Z'), name: 'Holiday', is_active: true }]);
    for (let day = 9; day <= 15; day++) {
      for (const hour of ['00', '08', '23']) {
        const date = `2026-11-${String(day).padStart(2, '0')}`;
        const arrival = await checkIn('employee', { notes: 'Extra work' }, new Date(`${date}T${hour}:00:00+07:00`));
        assert.equal(arrival.date, date, 'Monday through Sunday use the correct attendance date');
        existingForCheckout = { ...arrival.record, id: 'attendance' };
        await checkOut('employee', {}, new Date(`${date}T${hour}:01:00+07:00`));
        existingForCheckout = null;
      }
    }
  } finally {
    restores.reverse().forEach((restore) => restore());
    await prisma.$disconnect();
  }
});

