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

test('attendance records on a real database', { skip: !url }, async (t) => {
  const db = new PrismaClient({ datasourceUrl: url });
  (globalThis as unknown as { prisma: PrismaClient }).prisma = db;
  const { attendanceRecordsReport } = await import('../services/attendance-records.js');
  const { attendanceSummary } = await import('../services/attendance-summary.js');

  const tag = randomUUID().slice(0, 8);
  const branch = await db.branches.create({ data: { name: `Records test ${tag}`, location: 'Test' } });
  const week = await db.schedule_templates.create({ data: { title: `Records week ${tag}`, days: { mon: '0817', tue: '0817', wed: '0817', thu: '0817', fri: '0817', sat: 'OFF', sun: 'OFF' } } });
  const night = await db.shifts.create({ data: { name: `Night ${tag}`, branch_id: branch.id, shift_date: new Date('2025-09-01'), start_time: new Date('1970-01-01T22:00:00Z'), end_time: new Date('1970-01-01T06:00:00Z'), break_start: new Date('1970-01-01T02:00:00Z'), break_end: new Date('1970-01-01T03:00:00Z') } });
  const created: string[] = [];

  t.after(async () => {
    await db.employees.deleteMany({ where: { id: { in: created } } });
    await db.schedule_templates.delete({ where: { id: week.id } });
    await db.shifts.delete({ where: { id: night.id } });
    await db.holidays.deleteMany({ where: { branch_id: branch.id } });
    await db.branches.delete({ where: { id: branch.id } });
    await db.$disconnect();
  });

  async function employee(firstName: string, scheduled = true) {
    const row = await db.employees.create({ data: { first_name: firstName, last_name: 'Records', branch_id: branch.id, join_date: new Date('2025-01-01'), department: 'Sales' } });
    created.push(row.id);
    if (scheduled) await db.schedule_template_assignments.create({ data: { template_id: week.id, employee_id: row.id, effective_from: new Date('2025-01-01') } });
    return row;
  }
  const time = (value: string) => new Date(`1970-01-01T${value}:00.000Z`);
  const record = (employeeId: string, date: string, data: Record<string, unknown>) =>
    db.attendance_records.create({ data: { employee_id: employeeId, date: new Date(date), ...data } });
  const base = { branchId: branch.id, today: '2026-01-15', page: 1 };
  const run = (from: string, to: string, extra: Record<string, unknown> = {}) =>
    attendanceRecordsReport({ ...base, view: 'day', from, to, ...extra } as never);
  type Row = Record<string, any>;

  await t.test('no data gives an empty report', async () => {
    const report = await run('2025-09-01', '2025-09-05');
    assert.deepEqual([report.total, report.rows, report.cards], [0, [], { ontime: 0, late: 0, absent: 0, leave: 0 }]);
  });

  const main = await employee('Main');
  // Monday late with no saved hours (a manual entry), Tuesday on time, Wednesday holiday, Thursday absent.
  await record(main.id, '2025-09-01', { status: 'late', clock_in: time('08:24'), clock_out: time('17:00'), late_minutes: 9, clock_in_source: 'manual', clock_in_recorded_by: 'Tester', clock_out_source: 'self' });
  await record(main.id, '2025-09-02', { status: 'ontime', clock_in: time('07:55'), clock_out: time('17:00') });
  await db.holidays.create({ data: { name: 'Records holiday', date: new Date('2025-09-03'), year: 2025, branch_id: branch.id } });

  await t.test('absent rows have no times, holidays make no row, late counts from shift start', async () => {
    const rows = (await run('2025-09-01', '2025-09-04')).rows as Row[];
    assert.deepEqual(rows.map((row) => [row.date, row.state]), [['2025-09-04', 'absent'], ['2025-09-02', 'ontime'], ['2025-09-01', 'late']]);
    assert.deepEqual([rows[0].clock_in, rows[0].clock_out, rows[0].in_source], [null, null, null]);
    assert.deepEqual([rows[2].late_minutes, rows[2].hours, rows[2].in_source, rows[2].out_source, rows[2].in_by], [24, 7.6, 'manual', 'self', 'Tester']);
  });

  await t.test('source and status filters change rows and cards together', async () => {
    const manual = await run('2025-09-01', '2025-09-04', { source: 'manual' });
    assert.deepEqual([manual.total, manual.cards.late, manual.cards.ontime], [1, 1, 0]);
    assert.equal((await run('2025-09-01', '2025-09-04', { source: 'none' })).total, 1);
    assert.equal((await run('2025-09-01', '2025-09-04', { status: 'absent' })).total, 1);
  });

  await t.test('both views and Attendance Summary agree', async () => {
    const byDay = await run('2025-09-01', '2025-09-30', { person: main.id });
    const byEmployee = await run('2025-09-01', '2025-09-30', { person: main.id, view: 'employee' });
    assert.deepEqual(byDay.cards, byEmployee.cards);
    const [mine] = byEmployee.rows as Row[];
    const summary = await attendanceSummary({ ...base, from: '2025-09-01', to: '2025-09-30', person: main.id, sort: 'employee', direction: 'asc' });
    const [expected] = summary.rows;
    assert.deepEqual([mine.days, mine.late, mine.absent, mine.leave, mine.hours],
      [expected.present + expected.absent + expected.leave, expected.late, expected.absent, expected.leave, expected.hours]);
    assert.equal(mine.late_minutes, 24);
  });

  await t.test('a night shift stays on its start day', async () => {
    const worker = await employee('Night', false);
    await db.attendance_schedule_overrides.create({ data: { employee_id: worker.id, date: new Date('2025-10-06'), state: 'shift', shift_id: night.id } });
    await record(worker.id, '2025-10-06', { status: 'ontime', clock_in: time('22:00') });
    await record(worker.id, '2025-10-07', { status: 'ontime', clock_out: time('06:00') });
    const rows = (await run('2025-10-06', '2025-10-07', { person: worker.id })).rows as Row[];
    assert.deepEqual(rows.map((row) => [row.date, row.clock_out, row.hours, row.missing_checkout]), [['2025-10-06', '06:00:00', 7, false]]);
  });

  await t.test('an export returns every row, a page only 25', async () => {
    for (let index = 0; index < 26; index++) await employee(`Bulk${String(index).padStart(2, '0')}`);
    const page = await run('2025-11-03', '2025-11-04', { search: 'Bulk' });
    const all = await run('2025-11-03', '2025-11-04', { search: 'Bulk', all: true });
    assert.deepEqual([page.total, page.rows.length, all.rows.length, page.cards.absent], [52, 25, 52, 52]);
  });
});
