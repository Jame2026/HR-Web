/**
 * Runs only against a dedicated test database:
 *   REPORT_TEST_DATABASE_URL=postgresql://.../hr_report_test npx tsx --test <this file>
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { PrismaClient } from '@prisma/client';
import type { Request, Response } from 'express';

const url = process.env.REPORT_TEST_DATABASE_URL;
// Refuse anything that is not clearly a test database, because the test writes and deletes rows.
if (url && !new URL(url).pathname.endsWith('_test')) throw new Error('REPORT_TEST_DATABASE_URL must name a database ending in _test');

test('attendance summary on a real database', { skip: !url }, async (t) => {
  const db = new PrismaClient({ datasourceUrl: url });
  (globalThis as unknown as { prisma: PrismaClient }).prisma = db;
  const { attendanceSummary } = await import('../services/attendance-summary.js');
  const { attendanceSummaryReport } = await import('../controllers/attendance-summary.controller.js');

  const tag = randomUUID().slice(0, 8);
  const branch = await db.branches.create({ data: { name: `Report test ${tag}`, location: 'Test' } });
  const other = await db.branches.create({ data: { name: `Report other ${tag}`, location: 'Test' } });
  const template = await db.schedule_templates.create({ data: { title: `Week ${tag}`, days: { mon: '0817', tue: '0817', wed: '0817', thu: '0817', fri: '0817', sat: 'OFF', sun: 'OFF' } } });
  const role = await db.app_roles.create({ data: { name: `Manager ${tag}`, branch_id: branch.id, allowed_modules: ['reports'] } });
  const userId = randomUUID();
  await db.user_role_assignments.create({ data: { user_id: null, email: `${tag}@report.test`, role_id: role.id } });
  const created: string[] = [];

  async function employee(firstName: string, joined: string, branchId = branch.id, scheduled = true) {
    const row = await db.employees.create({ data: { first_name: firstName, last_name: 'Test', kh_name: 'សុខ ដារា', branch_id: branchId, join_date: new Date(joined), department: 'Sales', division: 'Retail', position: 'Cashier' } });
    created.push(row.id);
    if (scheduled) await db.schedule_template_assignments.create({ data: { template_id: template.id, employee_id: row.id, effective_from: new Date('2025-01-01') } });
    return row;
  }

  t.after(async () => {
    await db.employees.deleteMany({ where: { id: { in: created } } });
    await db.schedule_templates.delete({ where: { id: template.id } });
    await db.holidays.deleteMany({ where: { branch_id: { in: [branch.id, other.id] } } });
    await db.user_role_assignments.deleteMany({ where: { email: `${tag}@report.test` } });
    await db.app_roles.delete({ where: { id: role.id } });
    await db.branches.deleteMany({ where: { id: { in: [branch.id, other.id] } } });
    await db.$disconnect();
  });

  const query = (from: string, to: string, extra = {}) => attendanceSummary({
    branchId: branch.id, from, to, today: '2026-01-15', sort: 'employee' as const, direction: 'asc' as const, page: 1, ...extra,
  });
  const weekdays = (from: string, to: string) => {
    const dates: string[] = [];
    for (let day = new Date(from); day <= new Date(to); day.setUTCDate(day.getUTCDate() + 1)) {
      if (day.getUTCDay() % 6 !== 0) dates.push(day.toISOString().slice(0, 10));
    }
    return dates;
  };
  const time = (value: string) => new Date(`1970-01-01T${value}:00.000Z`);
  const record = (employeeId: string, date: string, status = 'ontime', clockOut: string | null = '17:00') => db.attendance_records.create({
    data: { employee_id: employeeId, date: new Date(date), status, clock_in: time('08:00'), clock_out: clockOut ? time(clockOut) : null, hours_worked: clockOut ? 8 : null },
  });

  await t.test('no employees gives an empty report', async () => {
    const report = await query('2025-09-02', '2025-09-30');
    assert.deepEqual([report.total, report.rows, report.cards.attendance, report.cards.punctuality], [0, [], null, null]);
  });

  const main = await employee('Main', '2025-01-01');

  await t.test('21 work days, 2 leave, 17 present, 5 late gives 89% and 71%', async () => {
    const days = weekdays('2025-09-02', '2025-09-30');
    assert.equal(days.length, 21);
    await db.leave_requests.create({ data: { employee_id: main.id, leave_type: 'Annual Leave', start_date: new Date(days[0]), end_date: new Date(days[1]), days: 2, status: 'approved' } });
    for (const [index, date] of days.slice(2, 19).entries()) await record(main.id, date, index < 5 ? 'late' : 'ontime');
    const report = await query('2025-09-02', '2025-09-30');
    const [row] = report.rows;
    assert.deepEqual([row.present, row.late, row.absent, row.leave, row.hours], [17, 5, 2, 2, 136]);
    assert.deepEqual([row.attendance, row.punctuality], [89, 71]);
    assert.deepEqual([report.cards.attendance, report.cards.punctuality, report.cards.absent], [89, 71, 2]);
    assert.deepEqual([row.division, row.department, row.position, row.kh_name], ['Retail', 'Sales', 'Cashier', 'សុខ ដារា']);
  });

  await t.test('days before joining and holidays are not absences', async () => {
    const joiner = await employee('Joiner', '2025-10-15');
    await db.holidays.create({ data: { name: 'Test holiday', date: new Date('2025-10-15'), year: 2025, branch_id: branch.id } });
    const [row] = (await query('2025-10-01', '2025-10-17', { search: 'Joiner' })).rows;
    // Only 16 and 17 October: the 15th is a holiday and earlier days are before joining.
    assert.deepEqual([row.id, row.absent, row.present], [joiner.id, 2, 0]);
  });

  await t.test('a missing check-out adds no hours', async () => {
    await record(main.id, '2025-11-03');
    await record(main.id, '2025-11-04', 'ontime', null);
    const [row] = (await query('2025-11-03', '2025-11-04', { search: 'Main' })).rows;
    assert.deepEqual([row.hours, row.present, row.missing_checkouts], [8, 2, 1]);
  });

  await t.test('an employee without a schedule shows no rate', async () => {
    await employee('Unplanned', '2025-01-01', branch.id, false);
    const [row] = (await query('2025-09-02', '2025-09-30', { search: 'Unplanned' })).rows;
    assert.deepEqual([row.no_schedule, row.attendance, row.punctuality, row.absent], [true, null, null, 0]);
  });

  await t.test('cards cover every filtered row, not only the page', async () => {
    for (let index = 0; index < 26; index++) await employee(`Bulk${String(index).padStart(2, '0')}`, '2025-01-01');
    const first = await query('2025-09-02', '2025-09-03', { search: 'Bulk' });
    const second = await query('2025-09-02', '2025-09-03', { search: 'Bulk', page: 2 });
    assert.deepEqual([first.total, first.rows.length, second.rows.length], [26, 25, 1]);
    assert.deepEqual([first.cards.absent, second.cards.absent], [52, 52]);
  });

  await t.test('a branch manager cannot ask for another branch', async () => {
    let status = 200;
    const call = async (branchId?: string) => {
      status = 200;
      const req = { query: { from: '2025-09-02', to: '2025-09-03', ...(branchId ? { branchId } : {}) }, user: { id: userId, email: `${tag}@report.test` } };
      await attendanceSummaryReport(req as unknown as Request, { json: () => undefined } as unknown as Response, (error?: unknown) => {
        const failure = error as { status?: number; statusCode?: number };
        status = failure.statusCode ?? failure.status ?? 500;
      });
      return status;
    };
    assert.deepEqual([await call(), await call(branch.id), await call(other.id)], [200, 200, 403]);
  });
});
