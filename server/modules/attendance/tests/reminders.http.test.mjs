import { expect, jest, test } from '@jest/globals';
import { configureEnvironment } from '../../auth/tests/support/http-harness.mjs';

configureEnvironment('postgresql://unused:unused@127.0.0.1:1/reminder_http_test');
const create = jest.fn();
const update = jest.fn();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: { telegram_reminder_deliveries: { create, update } } }));
const { TelegramAttendanceReminderService } = await import('../../../services/telegram-attendance-reminder.service.js');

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
