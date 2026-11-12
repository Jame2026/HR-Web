import { beforeEach, expect, jest, test } from '@jest/globals';

const records = [];
const tx = {
  $executeRaw: jest.fn().mockResolvedValue(undefined),
  attendance_records: {
    findMany: jest.fn(async () => records),
    create: jest.fn(async ({ data }) => {
      const record = { id: String(records.length + 1), ...data };
      records.push(record);
      return record;
    }),
    update: jest.fn(async ({ where, data }) => {
      const record = records.find((item) => item.id === where.id);
      Object.assign(record, data);
      return record;
    }),
  },
};
const prisma = {
  system_settings: { findMany: jest.fn(async () => []) },
  tasks: { findMany: jest.fn(async () => [{ title: 'Field visit', work_checked_in_at: new Date('2026-11-11T02:00:00Z') }]) },
  $transaction: jest.fn(async (callback) => callback(tx)),
};
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma }));
const { syncOutsideWorkAttendance } = await import('../services/outside-work-attendance.service.js');
beforeEach(() => { records.length = 0; jest.clearAllMocks(); });

test('outside-work sync fills past and current days, then makes no duplicate changes', async () => {
  const now = new Date('2026-11-12T12:00:00Z');
  expect(await syncOutsideWorkAttendance('employee-1', now)).toBe(true);
  expect(records.map((record) => record.date.toISOString().slice(0, 10))).toEqual(['2026-11-11', '2026-11-12']);
  expect(records.map((record) => record.clock_in.toISOString().slice(11, 19))).toEqual(['09:00:00', '08:00:00']);
  expect(records.map((record) => record.clock_out.toISOString().slice(11, 19))).toEqual(['18:00:00', '18:00:00']);
  expect(await syncOutsideWorkAttendance('employee-1', now)).toBe(false);
  expect(tx.attendance_records.create).toHaveBeenCalledTimes(2);
  expect(tx.attendance_records.update).not.toHaveBeenCalled();
});

test('outside-work sync updates an open current-day record at checkout time', async () => {
  records.push({ id: 'today', date: new Date('2026-11-12T00:00:00Z'), clock_in: new Date('1970-01-01T10:00:00Z'), clock_out: null, notes: 'Original note' });
  expect(await syncOutsideWorkAttendance('employee-1', new Date('2026-11-12T12:00:00Z'))).toBe(true);
  const today = records.find((record) => record.id === 'today');
  expect(today.clock_in.toISOString().slice(11, 19)).toBe('08:00:00');
  expect(today.clock_out.toISOString().slice(11, 19)).toBe('18:00:00');
  expect(today.notes).toBe('Original note\nAuto checkout at 6:00 PM (shift end 5:00 PM)');
  expect(tx.attendance_records.update).toHaveBeenCalledTimes(1);
});
