import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const env = {
  S3_AVATAR_PREFIX: 'public/avatars/',
  S3_ASSET_PHOTO_PREFIX: 'public/it-assets/',
  S3_PRIVATE_PREFIX: 'private/',
};
const createUploadUrl = jest.fn(async (key) => ({ uploadUrl: 'https://upload.invalid', publicUrl: `https://cdn.invalid/${key}`, key }));
const requireAssetManagement = jest.fn(async () => undefined);

jest.unstable_mockModule('../../../config/env.js', () => ({ env }));
jest.unstable_mockModule('../../../shared/storage/storage.service.js', () => ({
  storageService: { createUploadUrl },
  StorageService: class {},
}));
jest.unstable_mockModule('../../it-management/assets/services/it-asset-access.js', () => ({ requireAssetManagement }));
jest.unstable_mockModule('../services/avatar-folder.js', () => ({
  avatarOwnerFolder: jest.fn(async () => 'staff--00185'),
  isLegacyAvatarOwnerFolder: jest.fn(() => false),
}));

const { StorageController } = await import('../controllers/storage.controller.js');

function run(key, contentType, user = { id: 'account-id', employeeId: 'employee-id' }) {
  const controller = new StorageController();
  const res = { status: jest.fn(() => res), json: jest.fn(() => res) };
  const next = jest.fn();
  return controller.uploadUrl({ body: { key, contentType }, user }, res, next).then(() => ({
    key: createUploadUrl.mock.calls.at(-1)?.[0],
    next,
  }));
}

describe('MinIO upload roots', () => {
  beforeEach(() => {
    createUploadUrl.mockClear();
    requireAssetManagement.mockClear();
  });

  test('documents and other attachments are rooted under private/', async () => {
    expect((await run('documents/employees/123/documents/cv.pdf', 'application/pdf')).key)
      .toBe('private/documents/employees/123/documents/cv.pdf');
    expect((await run('avatars/employees/nssf/photo.jpg', 'image/jpeg')).key)
      .toBe('private/avatars/employees/nssf/photo.jpg');
  });

  test('profile avatars stay under public/avatars/<owner>/', async () => {
    expect((await run('avatars/avatars/account-id/photo.jpg', 'image/jpeg')).key)
      .toBe('public/avatars/staff--00185/photo.jpg');
  });

  test('asset photos stay under public/it-assets/', async () => {
    expect((await run('avatars/assets/inventory-photos/laptop.jpg', 'image/jpeg')).key)
      .toBe('public/it-assets/laptop.jpg');
    expect(requireAssetManagement).toHaveBeenCalled();
  });

  test('already rooted keys are not prefixed twice', async () => {
    expect((await run('private/documents/policy.pdf', 'application/pdf')).key)
      .toBe('private/documents/policy.pdf');
  });
});
