import { expect, jest, test } from '@jest/globals';

const settings = new Map([
  ['telegram_notify_enabled', 'true'],
  ['telegram_otp_chat_id', null],
  ['telegram_notifications_chat_id', 'notifications-chat'],
]);
const prisma = {
  system_settings: { findUnique: jest.fn(async ({ where }) => ({ value: settings.get(where.key) ?? null })) },
  user_role_assignments: { findFirst: jest.fn(async () => null) },
};
jest.unstable_mockModule('../../../config/env.js', () => ({ env: {
  TELEGRAM_BOT_TOKEN: 'test-bot-token', TELEGRAM_CHAT_ID: 'notifications-chat', FRONTEND_URL: 'https://hr.example.test',
} }));
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma }));
jest.unstable_mockModule('../../../config/logger.js', () => ({ logger: { warn: jest.fn(), info: jest.fn(), error: jest.fn() } }));
const { TelegramService } = await import('../telegram/services/telegram.service.js');

test('Telegram action delivery retries plain text when Telegram rejects HTML entities', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({ ok: false, description: 'button rejected' }) })
    .mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({ ok: false, description: "can't parse entities: invalid tag" }) })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ ok: true }) });
  try {
    await new TelegramService().sendActionNotification(
      { message: '<b>HR & update</b>', buttonText: 'Open', buttonUrl: 'https://hr.example.test/dashboard' },
      { id: 'user-1' },
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const first = JSON.parse(fetchMock.mock.calls[0][1].body);
    const fallback = JSON.parse(fetchMock.mock.calls[2][1].body);
    expect(first.parse_mode).toBe('HTML');
    expect(fallback).toMatchObject({ chat_id: 'notifications-chat', text: 'HR & update' });
    expect(fallback).not.toHaveProperty('parse_mode');
  } finally {
    fetchMock.mockRestore();
  }
});

test.each([
  ['before <b>bold</b> after', 'before bold after'],
  ['before <broken <<tag> after', 'before  after'],
  ['before <<unfinished', 'before <<unfinished'],
])('plain text fallback handles markup in %s', async (message, expected) => {
  const fetchMock = jest.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce({ ok: false, json: async () => ({ ok: false, description: "can't parse entities" }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) });
  try {
    await new TelegramService().sendActionNotification({ message }, { id: 'user-1' });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).text).toBe(expected);
  } finally {
    fetchMock.mockRestore();
  }
});
