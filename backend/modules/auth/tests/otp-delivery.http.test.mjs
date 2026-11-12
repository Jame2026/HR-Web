import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';

const prisma = {
  employees: { findFirst: jest.fn(async () => ({ first_name: 'Test', last_name: 'User' })) },
  system_settings: { findMany: jest.fn(async () => []) },
  users: { update: jest.fn(async () => ({})) },
};
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma }));
const { deliverPhoneOtp } = await import('../services/otp-delivery.js');
const originalFetch = globalThis.fetch;
beforeEach(() => jest.clearAllMocks());
afterEach(() => { globalThis.fetch = originalFetch; });

test('personal and group chats are both attempted before accepting bot delivery', async () => {
  globalThis.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ ok: true }) }));
  const channel = await deliverPhoneOtp('user', { telegram_chat_id: 'personal' }, '', '0123456', '123456',
    { botToken: 'bot', otpChatId: 'group', gatewayToken: null, otpEnabled: true });
  expect(channel).toBe('telegram');
  expect(globalThis.fetch).toHaveBeenCalledTimes(2);
});

test('gateway delivery works without a bot token', async () => {
  globalThis.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ ok: true }) }));
  const channel = await deliverPhoneOtp('user', {}, '', '0123456', '123456',
    { botToken: '', otpChatId: null, gatewayToken: 'gateway', otpEnabled: true });
  expect(channel).toBe('telegram_gateway');
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  expect(globalThis.fetch.mock.calls[0][0]).toBe('https://gatewayapi.telegram.org/sendVerificationMessage');
  expect(prisma.employees.findFirst).not.toHaveBeenCalled();
});
