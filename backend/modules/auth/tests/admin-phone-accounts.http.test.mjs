import { beforeEach, expect, jest, test } from '@jest/globals';
import bcrypt from 'bcryptjs';

const prisma = {
  users: { findFirst: jest.fn(), update: jest.fn(async () => ({})) },
  user_role_assignments: { findFirst: jest.fn(), update: jest.fn(async () => ({})), create: jest.fn(async () => ({})) },
  employees: { findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn(async () => ({})) },
};
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma }));
const createLocalAccount = jest.fn(async () => 'new-user');
jest.unstable_mockModule('../services/admin-auth-helpers.js', () => ({
  PHONE_EMAIL_DOMAIN: '@phone.test', INVITE_TOKEN_TTL_HOURS: 24,
  normalizePhone: (value) => value.replace(/\D/g, ''), isPhoneSyntheticEmail: () => false,
  callerRole: jest.fn(async () => ({})), assertUserManager: jest.fn(), createLocalAccount,
  issueOneTimeToken: jest.fn(async () => 'token'), resolveRedirectBase: jest.fn(() => 'https://example.test/invite'),
}));
const { createPhoneUser } = await import('../services/admin-phone-accounts.service.js');
beforeEach(() => {
  jest.clearAllMocks();
  prisma.users.findFirst.mockResolvedValue(null);
  prisma.user_role_assignments.findFirst.mockResolvedValue(null);
  prisma.employees.findFirst.mockResolvedValue(null);
});

test('updating an existing phone account hashes the validated trimmed password', async () => {
  prisma.users.findFirst.mockResolvedValue({ id: 'existing', raw_user_meta_data: {}, email_confirmed_at: null });
  await createPhoneUser('manager', undefined, { phone: '123456', password: '  secret  ' });
  const data = prisma.users.update.mock.calls[0][0].data;
  expect(await bcrypt.compare('secret', data.encrypted_password)).toBe(true);
  expect(await bcrypt.compare('  secret  ', data.encrypted_password)).toBe(false);
});

test('an unknown employee is rejected before account writes', async () => {
  prisma.employees.findUnique.mockResolvedValue(null);
  await expect(createPhoneUser('manager', undefined, { employeeId: 'missing', phone: '123456', password: 'secret' })).rejects.toThrow('Employee not found');
  expect(createLocalAccount).not.toHaveBeenCalled();
  expect(prisma.users.findFirst).not.toHaveBeenCalled();
  expect(prisma.user_role_assignments.create).not.toHaveBeenCalled();
});
