import { beforeEach, expect, jest, test } from '@jest/globals';

const update = jest.fn();
const upsert = jest.fn();
const transaction = jest.fn(async (work) => work({ work_locations: { update }, system_settings: { upsert } }));
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: { $transaction: transaction } }));
const { updateWorkLocation } = await import('../reference/services/reference-locations.service.js');

beforeEach(() => {
  jest.clearAllMocks();
  update.mockResolvedValue({ id: 'site' });
});

test('stores validated checkout settings', async () => {
  await updateWorkLocation('site', { auto_checkout_time: '18:30', is_auto_checkout_enabled: false });
  expect(upsert).toHaveBeenCalledTimes(2);
  expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ create: { key: 'site_auto_checkout_enabled_site', value: 'false', type: 'string' } }));
  expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ create: { key: 'site_auto_checkout_time_site', value: '18:30', type: 'string' } }));
});

test.each([
  [{ auto_checkout_time: {} }, 'auto_checkout_time must be a string'],
  [{ is_auto_checkout_enabled: {} }, 'is_auto_checkout_enabled must be a boolean'],
])('rejects invalid checkout settings before writing', async (input, message) => {
  await expect(updateWorkLocation('site', input)).rejects.toThrow(message);
  expect(transaction).not.toHaveBeenCalled();
});
