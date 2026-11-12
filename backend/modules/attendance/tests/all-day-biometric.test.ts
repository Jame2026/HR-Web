import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AttendanceService } from '../services/attendance.service.js';

const service = new AttendanceService();
const employee = (fourPunch: boolean) => ({
  first_name: 'Scan', last_name: 'Test',
  branches: { is_four_punch_enabled: fourPunch },
});

test('two- and four-punch devices accept arrivals and subsequent scans at all hours on all seven days', () => {
  for (const fourPunch of [false, true]) {
    for (let day = 9; day <= 15; day++) {
      for (let hour = 0; hour < 24; hour++) {
        const timeStr = `${String(hour).padStart(2, '0')}:15:00`;
        const params = { employee: employee(fourPunch), dateStr: `2026-11-${String(day).padStart(2, '0')}`, timeStr } as any;
        const arrival = service.calculatePunch(null, params);
        assert.equal(arrival.ignored, false);
        assert.equal(arrival.updatePayload.clock_in.toISOString().slice(11, 19), timeStr);
        const next = service.calculatePunch({ clock_in: new Date('1970-01-01T00:00:00Z') } as any, params);
        assert.equal(next.ignored, false);
        assert.ok(Object.keys(next.updatePayload).length > 0);
      }
    }
  }
});

test('four-punch classification retains the normal lunch and checkout sequence', () => {
  let record: any = null;
  for (const [timeStr, field] of [['07:30:00', 'clock_in'], ['12:00:00', 'break_out'], ['13:00:00', 'break_in'], ['17:00:00', 'clock_out']]) {
    const result = service.calculatePunch(record, { employee: employee(true), dateStr: '2026-11-09', timeStr } as any);
    assert.equal(result.ignored, false);
    assert.ok(result.updatePayload[field]);
    record = { ...record, ...result.updatePayload };
  }
});

test('two-punch calculation applies grace periods and subtracts the lunch break', () => {
  const configured = {
    ...employee(false),
    shifts: { start_time: new Date('1970-01-01T08:00:00Z'), end_time: new Date('1970-01-01T17:00:00Z'), late_grace_minutes: 10, early_leave_grace_minutes: 5 },
  };
  const arrival = service.calculatePunch(null, { employee: configured, timeStr: '08:20:00' } as any);
  assert.equal(arrival.updatePayload.status, 'late');
  assert.equal(arrival.updatePayload.late_minutes, 10);
  const departure = service.calculatePunch({ clock_in: arrival.updatePayload.clock_in } as any,
    { employee: configured, timeStr: '16:50:00' } as any);
  assert.equal(departure.updatePayload.hours_worked, 7.5);
  assert.equal(departure.updatePayload.early_leave_minutes, 5);
});

test('four-punch calculation carries morning lateness into the afternoon', () => {
  const configured = employee(true);
  const morning = service.calculatePunch(null, { employee: configured, timeStr: '07:50:00' } as any);
  const lunchOut = service.calculatePunch({ ...morning.updatePayload } as any,
    { employee: configured, timeStr: '12:00:00' } as any);
  const afternoon = service.calculatePunch({ ...morning.updatePayload, ...lunchOut.updatePayload } as any,
    { employee: configured, timeStr: '13:20:00' } as any);
  assert.equal(afternoon.updatePayload.status, 'late');
  assert.equal(afternoon.updatePayload.late_minutes, 10);
  assert.equal(afternoon.updatePayload.notes, morning.updatePayload.notes);
});
