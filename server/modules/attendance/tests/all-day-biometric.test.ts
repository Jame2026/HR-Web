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
