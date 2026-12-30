import assert from 'node:assert/strict';
import test from 'node:test';

(globalThis as unknown as { prisma: unknown }).prisma = {};
const { workforceTrend, teamSizes } = await import('../services/core-hr-summary.service.js');

const BRANCH = '00000000-0000-4000-8000-00000000000a';

function employee(joined: string, department: string | null, exited?: string) {
  return {
    first_name: 'A', last_name: 'B', branch_id: BRANCH, status: exited ? 'inactive' : 'active', department,
    join_date: new Date(joined),
    employee_exits: exited ? [{ last_working_day: new Date(exited), exit_type: 'resignation' }] : [],
    employee_movements: [],
  };
}

test('an empty branch reports twelve months of zeros', () => {
  const trend = workforceTrend([], BRANCH, '2026-03-15');
  assert.equal(trend.length, 12);
  assert.deepEqual([trend[0].month, trend[11].month], ['2025-04', '2026-03']);
  assert.ok(trend.every((row) => !row.hires && !row.exits && !row.turnover && !row.staff.length));
});

test('the current month counts joins and exits up to today only', () => {
  const trend = workforceTrend([
    employee('2025-01-01', 'Sales'),
    employee('2025-01-01', 'Sales', '2026-03-10'),
    employee('2026-03-02', null),
    employee('2026-03-20', 'Sales'),
  ], BRANCH, '2026-03-15');
  const current = trend[11];
  assert.deepEqual([current.hires, current.exits, current.staff.length, current.turnover], [1, 1, 2, 50]);
  assert.deepEqual(teamSizes(current.staff).sort((a, b) => a.name.localeCompare(b.name)),
    [{ name: 'Sales', count: 1 }, { name: 'Unassigned', count: 1 }]);
});
