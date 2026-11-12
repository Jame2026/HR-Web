import { beforeEach, expect, jest, test } from '@jest/globals';

const assignments = { findFirst: jest.fn(), updateMany: jest.fn(), update: jest.fn(), create: jest.fn() };
const users = { findUnique: jest.fn(), findFirst: jest.fn() };
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: { user_role_assignments: assignments, users } }));
const createLocalAccount = jest.fn(async () => 'new-user');
jest.unstable_mockModule('../services/admin-auth-helpers.js', () => ({
  INVITE_TOKEN_TTL_HOURS: 24, MOBILE_BRIDGE_HOST: 'localhost',
  callerRole: jest.fn(async () => ({})), assertUserManager: jest.fn(), createLocalAccount,
  issueOneTimeToken: jest.fn(async () => 'token'), resolveRedirectBase: jest.fn(() => 'https://example.test/invite'),
  buildInviteEmail: jest.fn(() => '<p>Invite</p>'),
}));
const sendMail = jest.fn(async () => ({}));
jest.unstable_mockModule('../../../services/smtp.service.js', () => ({ createSmtpTransporter: jest.fn(async () => ({ transporter: { sendMail }, from: 'hr@example.test' })) }));
jest.unstable_mockModule('../../notifications/index.js', () => ({ sendTelegramNotification: jest.fn() }));
const { inviteUser } = await import('../services/admin-invitations.service.js');
beforeEach(() => {
  jest.clearAllMocks();
  assignments.findFirst.mockResolvedValue(null);
  users.findFirst.mockResolvedValue(null);
});

test('inviting a new email creates and links a pending account', async () => {
  const result = await inviteUser('manager', undefined, { email: ' NEW@Example.test ', displayName: 'New User' });
  expect(assignments.create).toHaveBeenCalledWith({ data: { email: 'new@example.test', display_name: 'New User', role_id: null } });
  expect(createLocalAccount).toHaveBeenCalledWith(expect.objectContaining({ email: 'new@example.test', confirmed: false }));
  expect(assignments.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { user_id: 'new-user' } }));
  expect(sendMail).toHaveBeenCalledTimes(1);
  expect(result.user).toEqual({ id: 'new-user', email: 'new@example.test' });
});

test('an active account cannot be invited again', async () => {
  users.findFirst.mockResolvedValue({ id: 'active', email_confirmed_at: new Date(), raw_user_meta_data: {} });
  await expect(inviteUser('manager', undefined, { email: 'active@example.test' })).rejects.toThrow('User already has an active account');
  expect(sendMail).not.toHaveBeenCalled();
});

test('a failed invitation email reports the delivery error', async () => {
  sendMail.mockRejectedValueOnce(new Error('SMTP unavailable'));
  await expect(inviteUser('manager', undefined, { email: 'new@example.test' })).rejects.toThrow('SMTP unavailable');
});
