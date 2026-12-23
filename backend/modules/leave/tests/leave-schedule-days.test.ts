import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { templatesForDate, type TemplateRow } from '../../attendance/services/web-attendance-rules.js';
import { followsWorkSchedule } from '../policies/leave-type-rules.js';
import { calculateAnnualLeaveForShifts } from '../services/annual-leave-calculation.js';

const full = { startMinute: 480, endMinute: 1020, breaks: [{ startMinute: 720, endMinute: 780 }] };
const half = { startMinute: 480, endMinute: 720 };

describe('leave days follow the shift length', () => {
  test('Friday to Tuesday with a half-day Saturday and Sunday off is 3.5 days', () => {
    assert.equal(calculateAnnualLeaveForShifts([full, half, full, full], { kind: 'daily' }).days, 3.5);
  });

  test('a half-day request is 0.5 on any shift', () => {
    assert.equal(calculateAnnualLeaveForShifts([full], { kind: 'half' }).days, 0.5);
    assert.equal(calculateAnnualLeaveForShifts([half], { kind: 'half' }).days, 0.5);
  });

  test('hourly leave covering a whole half-day shift is 0.5', () => {
    assert.equal(calculateAnnualLeaveForShifts([half], { kind: 'hourly', startMinute: 480, endMinute: 720 }).days, 0.5);
    assert.equal(calculateAnnualLeaveForShifts([full], { kind: 'hourly', startMinute: 480, endMinute: 720 }).days, 0.5);
  });

  test('maternity leave keeps calendar days', () => {
    for (const type of ['maternity', 'ML', 'ml', 'Maternity Leave']) assert.equal(followsWorkSchedule(type), false);
    for (const type of ['annual', 'AL', 'sick', 'special', 'paternity', 'PL']) assert.equal(followsWorkSchedule(type), true);
  });
});

describe('template in force on each date', () => {
  const normal: TemplateRow = { days: { sat: '0901' }, assigned_employee_ids: [], assignment_periods: [
    { employee_id: 'a', effective_from: '2000-01-01', effective_to: '2026-12-19' },
    { employee_id: 'a', effective_from: '2027-01-01', effective_to: null },
  ] };
  const temporary: TemplateRow = { days: { sat: '0705' }, assigned_employee_ids: ['a', 'b'], assignment_periods: [
    { employee_id: 'a', effective_from: '2026-12-20', effective_to: '2026-12-31' },
  ] };
  const saturday = (employeeId: string, date: string) => templatesForDate([temporary, normal], employeeId, date).map((template) => template.days?.sat);

  test('a temporary template only applies inside its dates', () => {
    assert.deepEqual(saturday('a', '2026-12-05'), ['0901']);
    assert.deepEqual(saturday('a', '2026-12-26'), ['0705']);
    assert.deepEqual(saturday('a', '2027-01-02'), ['0901']);
  });

  test('an employee without dated periods keeps the assigned template', () => {
    assert.deepEqual(saturday('b', '2026-12-05'), ['0705']);
  });

  test('a disabled template is ignored', () => {
    assert.deepEqual(templatesForDate([{ ...temporary, status: 'Disabled' }], 'a', '2026-12-26'), []);
  });
});
