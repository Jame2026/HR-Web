import assert from 'node:assert/strict';
import test from 'node:test';
import { calcOvertimeHours } from '../../services/overtime-hours.js';

test('single-day overtime subtracts the break', () => {
  assert.equal(calcOvertimeHours('2026-10-30', '2026-10-30', '18:00', '21:30', 30), 3);
});

test('overtime crossing midnight wraps to the next day', () => {
  assert.equal(calcOvertimeHours('2026-10-30', '2026-10-30', '22:00', '02:00'), 4);
});

test('multi-day ranges multiply the daily hours', () => {
  assert.equal(calcOvertimeHours('2026-10-30', '2026-11-01', '18:00', '20:00'), 6);
});

test('a reversed date range counts as one day', () => {
  assert.equal(calcOvertimeHours('2026-11-02', '2026-10-30', '18:00', '19:00'), 1);
});
