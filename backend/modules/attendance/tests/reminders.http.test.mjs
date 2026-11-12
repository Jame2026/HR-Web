import { expect, jest, test } from '@jest/globals';
import { configureEnvironment } from '../../auth/tests/support/http-harness.mjs';

configureEnvironment('postgresql://unused:unused@127.0.0.1:1/reminder_http_test');
const create = jest.fn();
const update = jest.fn();
const prisma = {
  telegram_reminder_deliveries: { create, update },
  system_settings: { findUnique: jest.fn(), findMany: jest.fn() },
  employees: { findMany: jest.fn() }, shifts: { findMany: jest.fn() },
  shift_assignments: { findMany: jest.fn() }, attendance_records: { findMany: jest.fn() },
  leave_requests: { findMany: jest.fn() }, branches: { findMany: jest.fn() }, work_locations: { findMany: jest.fn() },
};
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma }));
const { TelegramAttendanceReminderService } = await import('../services/telegram-attendance-reminder.service.js');

test('due reminder is sent once and duplicate delivery is skipped', async () => {
  const service = new TelegramAttendanceReminderService();
  const send = jest.spyOn(service, 'sendMessage').mockResolvedValue(undefined);
  create.mockResolvedValueOnce({}).mockRejectedValueOnce({ code: 'P2002' });
  update.mockResolvedValue({});
  const schedule = { key: 'shift-1', employeeId: 'emp-1', date: '2026-11-07', name: 'Office', start: 480, end: 1020, grace: 0, overnight: false, checkInRequired: true, checkOutRequired: true };
  const employee = { first_name: 'Test', last_name: 'User', telegram_chat_id: 'test-chat' };
  await service.reminder(schedule, employee, 'check_in', 480, 480);
  await service.reminder(schedule, employee, 'check_in', 480, 480);
  expect(create).toHaveBeenCalledTimes(2);
  expect(send).toHaveBeenCalledTimes(1);
  expect(update).toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'sent' } }));
});

test('run builds assigned and fallback schedules', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-11-12T02:00:00Z'));
  try {
    const service = new TelegramAttendanceReminderService();
    const reminder = jest.spyOn(service, 'reminder').mockResolvedValue(undefined);
    prisma.system_settings.findUnique.mockResolvedValue({ value: 'true' });
    prisma.system_settings.findMany.mockResolvedValue([]);
    prisma.employees.findMany.mockResolvedValue([
      { id: 'assigned', first_name: 'A', last_name: 'One', telegram_chat_id: 'chat-a', branch_id: 'branch', default_work_location_id: null },
      { id: 'fallback', first_name: 'B', last_name: 'Two', telegram_chat_id: 'chat-b', branch_id: 'branch', default_work_location_id: null },
    ]);
    prisma.shifts.findMany.mockResolvedValue([{ id: 'shift', name: 'Morning', shift_date: new Date('2026-11-12T00:00:00Z'), start_time: new Date('1970-01-01T08:00:00Z'), end_time: new Date('1970-01-01T17:00:00Z'), late_grace_minutes: 15, is_overnight: false, must_mark_check_in: true, must_mark_check_out: true }]);
    prisma.shift_assignments.findMany.mockResolvedValue([{ id: 'assignment', shift_id: 'shift', employee_id: 'assigned' }]);
    prisma.attendance_records.findMany.mockResolvedValue([]);
    prisma.leave_requests.findMany.mockResolvedValue([]);
    prisma.branches.findMany.mockResolvedValue([{ id: 'branch', name: 'Office', work_start_time: null, work_end_time: null, late_grace_minutes: null }]);
    prisma.work_locations.findMany.mockResolvedValue([]);
    await service.run();
    expect(reminder.mock.calls.map(([schedule, , type]) => [schedule.employeeId, type])).toEqual([
      ['assigned', 'check_in'], ['assigned', 'check_out'], ['fallback', 'check_in'], ['fallback', 'check_out'],
    ]);
  } finally {
    jest.useRealTimers();
  }
});
