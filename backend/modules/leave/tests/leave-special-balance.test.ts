import assert from 'node:assert/strict';
import test from 'node:test';

let requests: Array<{ leave_type: string; start_date: Date; end_date: Date; days: number }> = [];
let savedDays: number | null = null;
const employee = {
  join_date: new Date('2024-01-01'), start_date: null, al_confirmed_at: null, contract_type: null,
  employment_type: 'FULL-TIME', annual_leave_days: 0, last_working_day: null, nationality: 'Khmer', department: null,
};
const db = {
  $queryRaw: async (query: TemplateStringsArray) => {
    const sql = query.join('?');
    if (sql.includes('FROM public.employees')) return [employee];
    if (sql.includes('leave_type_policies')) return savedDays === null ? [] : [{ default_days: savedDays }];
    return [];
  },
  leave_types: { findMany: async () => [{ id: '00000000-0000-4000-8000-000000000002', code: 'SP', name: 'Special Leave', rate: 1, is_unpaid: false, is_active: true }] },
  leave_requests: { findMany: async () => requests },
  leave_entitlement_rules: { findMany: async () => [] },
};
(globalThis as unknown as { prisma: unknown }).prisma = db;
const { assertLeaveBalanceAllowed } = await import('../policies/leave-balance-policy.js');

const taken = (days: number, start: string, end: string) => ({ leave_type: 'special', start_date: new Date(start), end_date: new Date(end), days });
const ask = (days: number, start = '2026-12-25', end = '2026-12-28') => assertLeaveBalanceAllowed(db as never, {
  employeeId: '00000000-0000-4000-8000-000000000001', leaveTypeInput: 'special', startDate: start, endDate: end, days,
});

test('one special leave request cannot be longer than 7 days', async () => {
  requests = []; savedDays = null;
  await ask(7);
  await assert.rejects(ask(7.5), /requested 7\.5 day\(s\), available 7 day\(s\)/);
});

test('days already requested in the year count towards the 7 days', async () => {
  requests = [taken(6.5, '2026-11-04', '2026-11-11')]; savedDays = null;
  await ask(0.5);
  await assert.rejects(ask(2.5), /requested 2\.5 day\(s\), available 0\.5 day\(s\)/);
});

test('a new year starts with 7 days again', async () => {
  requests = [taken(7, '2026-11-04', '2026-11-11')]; savedDays = null;
  await ask(7, '2027-01-04', '2027-01-11');
});

test('a saved yearly limit replaces the default', async () => {
  requests = []; savedDays = 5;
  await assert.rejects(ask(6), /available 5 day\(s\)/);
});

test('a request cannot be longer than the days set for its reason', async () => {
  requests = []; savedDays = null;
  const { assertLeaveOptionDays } = await import('../policies/leave-option-limit.js');
  const check = (reason: string, days: number, saved: Parameters<typeof assertLeaveOptionDays>[1] = null) => () => assertLeaveOptionDays('special', saved, reason, days);
  assert.throws(check("[Category: Wedding of employee's child]\ntest", 6.5), /allows up to 1 day\(s\)\. You requested 6\.5 day\(s\)/);
  assert.throws(check('[Category: រៀបអាពាហ៍ពិពាហ៍កូន]\ntest', 2), /up to 1 day/);
  assert.doesNotThrow(check("[Category: Employee's own wedding]\ntest", 2.5));
  assert.doesNotThrow(check("[Category: Employee's own wedding]\ntest", 3));
  assert.doesNotThrow(check('test', 6.5));
  const saved = [{ id: 'x', name: 'Moving house', days: 2 }, { id: 'y', name: 'Other', days: 0 }];
  assert.throws(check('[Category: Moving house]\ntest', 3, saved), /up to 2 day/);
  assert.doesNotThrow(check('[Category: Other]\ntest', 6, saved));
});

test('the reason limit is checked when a request is submitted', async () => {
  requests = []; savedDays = null;
  await assert.rejects(assertLeaveBalanceAllowed(db as never, {
    employeeId: '00000000-0000-4000-8000-000000000001', leaveTypeInput: 'special', startDate: '2026-12-25', endDate: '2026-12-29', days: 3.5,
    reason: "[Category: Employee's own wedding]\ntest",
  }), /allows up to 3 day\(s\)/);
});

test('the server and the form use the same default reasons', async () => {
  const { DEFAULT_LEAVE_OPTIONS } = await import('../policies/leave-option-limit.js');
  const file = '../../../../frontend/src/features/leave-holidays/leave/utils/leaveOptions.ts';
  const { defaultLeaveOptions } = await import(file) as { defaultLeaveOptions: (slug: string) => unknown };
  assert.deepEqual(DEFAULT_LEAVE_OPTIONS.special, defaultLeaveOptions('special'));
});
