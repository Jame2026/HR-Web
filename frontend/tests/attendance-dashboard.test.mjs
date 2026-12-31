import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDashboard, dashboardMonths } from '../src/features/attendance-scheduling/attendance-logs/dashboard/dashboardMetrics.ts';

const employee = (id, department, status = 'active') => ({ id, first_name: id, last_name: 'X', department, status });
const record = (employee_id, date, over = {}) => ({ employee_id, date, clock_in: '08:00:00', clock_out: '17:00:00', status: 'ontime', late_minutes: 0, ...over });
const employees = [employee('a', 'Ops'), employee('b', 'Ops'), employee('c', 'HR'), employee('gone', 'HR', 'exited')];
const records = [
  record('a', '2026-12-01'), record('b', '2026-12-01', { status: 'late', late_minutes: 20 }),
  record('a', '2026-12-02', { clock_out: null }), record('c', '2026-12-03'),
  record('c', '2026-11-30'), record('b', '2026-12-04', { clock_in: null, status: 'absent' }),
];
const build = (over = {}) => buildDashboard({ records, employees, month: '2026-12', department: 'all', today: '2026-12-05', ...over });

test('counts only check-ins of the chosen month', () => {
  const data = build();
  assert.equal(data.employees, 3);
  assert.equal(data.records, 4);
  assert.equal(data.late, 1);
  assert.equal(data.onTimeRate, 75);
  assert.equal(data.lastDay, '2026-12-03');
  assert.equal(data.checkedIn, 1);
  assert.equal(data.noRecord, 2);
  assert.equal(data.daysTracked, 3);
  assert.equal(data.daysWithoutRecord, 2);
});

test('lists late arrivals and missing check-outs, newest first', () => {
  assert.deepEqual(build().review.map((item) => [item.employeeId, item.lateMinutes]), [['a', null], ['b', 20]]);
});

test('ranks departments from lowest on-time rate and filters by one', () => {
  assert.deepEqual(build().departments, [{ name: 'Ops', rate: 67 }, { name: 'HR', rate: 100 }]);
  assert.equal(build({ department: 'HR' }).records, 1);
});

test('offers months with check-ins and the current one', () => {
  assert.deepEqual(dashboardMonths(records, '2027-01-02'), ['2027-01', '2026-12', '2026-11']);
});
