/**
 * Runs only against a dedicated test database:
 *   REPORT_TEST_DATABASE_URL=postgresql://.../hr_report_test npx tsx --test <this file>
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { PrismaClient } from '@prisma/client';

const url = process.env.REPORT_TEST_DATABASE_URL;
if (url && !new URL(url).pathname.endsWith('_test')) throw new Error('REPORT_TEST_DATABASE_URL must name a database ending in _test');

test('attendance schedules on a real database', { skip: !url }, async (t) => {
  const db = new PrismaClient({ datasourceUrl: url });
  (globalThis as unknown as { prisma: PrismaClient }).prisma = db;
  const { attendanceSchedulesReport } = await import('../services/attendance-schedules.js');

  const tag = randomUUID().slice(0, 8);
  const branch = await db.branches.create({ data: { name: `Schedule test ${tag}`, location: 'Test' } });
  const created: string[] = [];
  const shiftIds: string[] = [];
  t.after(async () => {
    await db.shifts.deleteMany({ where: { id: { in: shiftIds } } });
    await db.employees.deleteMany({ where: { id: { in: created } } });
    await db.branches.delete({ where: { id: branch.id } });
    await db.$disconnect();
  });

  const time = (value: string) => new Date(`1970-01-01T${value}:00.000Z`);
  async function employee(firstName: string, department = 'Sales') {
    const row = await db.employees.create({ data: { first_name: firstName, last_name: 'Plan', branch_id: branch.id, join_date: new Date('2025-01-01'), department } });
    created.push(row.id);
    return row;
  }
  async function shift(name: string, date: string, start: string, end: string, people: string[], rest: [string, string] = ['12:00', '13:00']) {
    const row = await db.shifts.create({ data: { name, branch_id: branch.id, shift_date: new Date(date), start_time: time(start), end_time: time(end), break_start: time(rest[0]), break_end: time(rest[1]) } });
    shiftIds.push(row.id);
    for (const employee_id of people) await db.shift_assignments.create({ data: { shift_id: row.id, employee_id } });
    return row;
  }
  const run = (from: string, to: string, extra: Record<string, unknown> = {}) =>
    attendanceSchedulesReport({ branchId: branch.id, from, to, today: '2026-01-15', view: 'shift', page: 1, ...extra });
  type Row = Record<string, any>;

  await t.test('no data gives an empty report', async () => {
    const report = await run('2025-09-01', '2025-09-07');
    assert.deepEqual([report.total, report.rows, report.cards], [0, [], { shifts: 0, assigned: 0, hours: 0 }]);
  });

  const ana = await employee('Ana');
  const ben = await employee('Ben', 'HR');

  await t.test('approved leave is not assigned, pending leave is, with a note', async () => {
    await shift('Day', '2025-09-01', '08:00', '17:00', [ana.id, ben.id]);
    await db.leave_requests.create({ data: { employee_id: ana.id, leave_type: 'Annual Leave', start_date: new Date('2025-09-01'), end_date: new Date('2025-09-01'), days: 1, status: 'approved' } });
    await db.leave_requests.create({ data: { employee_id: ben.id, leave_type: 'Annual Leave', start_date: new Date('2025-09-01'), end_date: new Date('2025-09-01'), days: 1, status: 'pending' } });
    const [row] = (await run('2025-09-01', '2025-09-01')).rows as Row[];
    assert.deepEqual([row.assigned, row.hours, row.leavePending, row.onLeave.length], [1, 8, true, 1]);
  });

  await t.test('five shifts count one person once, and both views total the same hours', async () => {
    for (let day = 8; day <= 12; day++) await shift('Day', `2025-09-${String(day).padStart(2, '0')}`, '08:00', '17:00', [ana.id]);
    const byShift = await run('2025-09-08', '2025-09-14');
    const byEmployee = await run('2025-09-08', '2025-09-14', { view: 'employee' });
    assert.deepEqual(byShift.cards, { shifts: 5, assigned: 1, hours: 40 });
    assert.deepEqual(byEmployee.cards, byShift.cards);
    const [row] = byEmployee.rows as Row[];
    assert.deepEqual([row.days, row.hours, byEmployee.dayColumns.length], [5, 40, 7]);
  });

  await t.test('a night shift is 7 hours on its start day', async () => {
    await shift('Night', '2025-09-15', '22:00', '06:00', [ana.id], ['02:00', '03:00']);
    const report = await run('2025-09-15', '2025-09-16');
    assert.deepEqual((report.rows as Row[]).map((row) => [row.date, row.hours]), [['2025-09-15', 7]]);
  });

  await t.test('a department filter keeps the whole shift team', async () => {
    await shift('Team', '2025-09-22', '08:00', '17:00', [ana.id, ben.id]);
    const report = await run('2025-09-22', '2025-09-22', { department: 'HR' });
    assert.deepEqual([(report.rows as Row[])[0].assigned, report.cards.assigned], [2, 2]);
  });

  await t.test('two overlapping shifts are marked', async () => {
    await shift('Early', '2025-09-29', '08:00', '14:00', [ana.id]);
    await shift('Late', '2025-09-29', '13:00', '18:00', [ana.id]);
    const rows = (await run('2025-09-29', '2025-09-29')).rows as Row[];
    assert.deepEqual(rows.map((row) => row.overlap), [true, true]);
  });

  await t.test('an export returns every row, a page only 25', async () => {
    for (let day = 1; day <= 30; day++) await shift('Daily', `2025-11-${String(day).padStart(2, '0')}`, '08:00', '17:00', []);
    const page = await run('2025-11-01', '2025-11-30');
    const all = await run('2025-11-01', '2025-11-30', { all: true });
    assert.deepEqual([page.total, page.rows.length, all.rows.length], [30, 25, 30]);
  });
});
