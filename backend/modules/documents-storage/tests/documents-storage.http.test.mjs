import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://127.0.0.1:1/documents_storage_http_test');
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
const { env } = await import('../../../config/env.js');
const { storageService } = await import('../../../shared/storage/storage.service.js');
const employeeId = randomUUID();
const colleagueId = randomUUID();
const branchId = randomUUID();
let staffToken;

afterAll(() => cacheService.clear());
beforeEach(async () => {
  jest.restoreAllMocks();
  store.reset();
  cacheService.clear();
  const email = 'storage-staff@example.invalid';
  store.tables.employees.push({ id: employeeId, email, first_name: 'សុភា', last_name: 'Sok /', employee_code: '00185', branch_id: branchId, role: 'STAFF', deleted_at: null });
  store.tables.employees.push({ id: colleagueId, email: 'colleague@example.invalid', branch_id: branchId, role: 'STAFF', deleted_at: null });
  store.tables.user_role_assignments.push({
    user_id: employeeId, email, deleted_at: null,
    app_roles: { name: 'staff', branch_id: branchId, is_admin: false, allowed_modules: ['documents'] },
  });
  staffToken = (await tokenService.createSession({ id: employeeId, email })).accessToken;
});

describe.each(['/api', '/api/v1'])('%s documents and storage', prefix => {
  test.each([
    ['GET', '/documents'],
    ['POST', '/documents'],
    ['POST', '/document-folders'],
    ['POST', '/storage/upload-url'],
    ['POST', '/storage/download-url'],
    ['POST', '/storage/delete'],
  ])('%s %s remains mounted and requires authentication', async (method, path) => {
    await request(app)[method.toLowerCase()](prefix + path).send({}).expect(401);
  });

  test('authorized storage upload, preview/download and delete pass through the module guards', async () => {
    jest.spyOn(storageService, 'createUploadUrl').mockResolvedValue({ uploadUrl: 'https://storage.example.invalid/upload', publicUrl: '', key: 'documents/report.pdf' });
    jest.spyOn(storageService, 'createDownloadUrl').mockResolvedValue({ downloadUrl: 'https://storage.example.invalid/download', key: 'documents/report.pdf' });
    jest.spyOn(storageService, 'deleteObject').mockResolvedValue(undefined);

    const upload = await request(app).post(`${prefix}/storage/upload-url`).auth(staffToken, { type: 'bearer' })
      .send({ key: 'documents/report.pdf', contentType: 'application/pdf' }).expect(200);
    expect(upload.body.data.key).toBe('documents/report.pdf');
    const download = await request(app).post(`${prefix}/storage/download-url`).auth(staffToken, { type: 'bearer' })
      .send({ key: 'documents/report.pdf' }).expect(200);
    expect(download.body.data.downloadUrl).toContain('/download');
    await request(app).post(`${prefix}/storage/delete`).auth(staffToken, { type: 'bearer' })
      .send({ key: 'documents/report.pdf' }).expect(200);
    expect(storageService.deleteObject).toHaveBeenCalledWith('documents/report.pdf');
  });

  test('stored image URLs use the same permissions as object keys', async () => {
    const key = `avatars/avatars/${employeeId}/photo.jpg`;
    const url = 'https://storage.example.invalid/hrsystem/' + key;
    jest.spyOn(storageService, 'keyFromPublicUrl').mockImplementation(value =>
      value === url ? key : value.includes(colleagueId) ? `avatars/employees/${colleagueId}/avatars/photo.jpg` : null,
    );
    const download = jest.spyOn(storageService, 'createDownloadUrl')
      .mockResolvedValue({ downloadUrl: 'https://storage.example.invalid/signed-photo', key });
    await request(app).post(`${prefix}/storage/download-url`).auth(staffToken, { type: 'bearer' })
      .send({ url }).expect(200);
    await request(app).post(`${prefix}/storage/download-url`).auth(staffToken, { type: 'bearer' })
      .send({ url: `https://storage.example.invalid/hrsystem/avatars/employees/${colleagueId}/avatars/photo.jpg` }).expect(403);
    await request(app).post(`${prefix}/storage/download-url`).auth(staffToken, { type: 'bearer' })
      .send({ url: 'https://unrelated.example.invalid/photo.jpg' }).expect(400);
    expect(download).toHaveBeenCalledTimes(1);
    expect(download).toHaveBeenCalledWith(key);
  });

  test('MinIO profile photos land in the public avatars folder and remain owner-scoped for deletion', async () => {
    const previous = env.S3_AVATAR_PREFIX;
    env.S3_AVATAR_PREFIX = 'public/avatars/';
    try {
      const key = 'public/avatars/sok-សុភា--00185/photo.jpg';
      const upload = jest.spyOn(storageService, 'createUploadUrl').mockResolvedValue({ key });
      const remove = jest.spyOn(storageService, 'deleteObject').mockResolvedValue(undefined);
      jest.spyOn(storageService, 'getObjectMetadata').mockImplementation(async (objectKey) =>
        objectKey === key ? { 'avatar-owner': employeeId } : { 'avatar-owner': colleagueId },
      );
      await request(app).post(`${prefix}/storage/upload-url`).auth(staffToken, { type: 'bearer' })
        .send({ key: `avatars/avatars/${employeeId}/photo.jpg`, contentType: 'image/jpeg' }).expect(200);
      expect(upload).toHaveBeenCalledWith(key, 'image/jpeg', { 'avatar-owner': employeeId });
      await request(app).post(`${prefix}/storage/upload-url`).auth(staffToken, { type: 'bearer' })
        .send({ key: `avatars/avatars/${colleagueId}/photo.jpg`, contentType: 'image/jpeg' }).expect(403);
      await request(app).post(`${prefix}/storage/delete`).auth(staffToken, { type: 'bearer' })
        .send({ key }).expect(200);
      await request(app).post(`${prefix}/storage/delete`).auth(staffToken, { type: 'bearer' })
        .send({ key: `public/avatars/${employeeId}/legacy.jpg` }).expect(200);
      await request(app).post(`${prefix}/storage/delete`).auth(staffToken, { type: 'bearer' })
        .send({ key: `public/avatars/sok-សុភា--${employeeId}/legacy.jpg` }).expect(200);
      await request(app).post(`${prefix}/storage/delete`).auth(staffToken, { type: 'bearer' })
        .send({ key: `public/avatars/${colleagueId}/photo.jpg` }).expect(403);
      await request(app).post(`${prefix}/storage/delete`).auth(staffToken, { type: 'bearer' })
        .send({ key: 'public/avatars/sok-សុភា--00185/another-users-photo.jpg' }).expect(403);
      expect(remove).toHaveBeenCalledTimes(3);
    } finally {
      env.S3_AVATAR_PREFIX = previous;
    }
  });

  test('MinIO inventory photos are signed under the configured public asset prefix', async () => {
    const previous = env.S3_ASSET_PHOTO_PREFIX;
    env.S3_ASSET_PHOTO_PREFIX = 'public/it-assets/';
    try {
      const key = 'public/it-assets/unique_msi.jpg';
      const input = { key: 'avatars/assets/inventory-photos/unique_msi.jpg', contentType: 'image/jpeg' };
      const upload = jest.spyOn(storageService, 'createUploadUrl').mockResolvedValue({ key });
      await request(app).post(`${prefix}/storage/upload-url`).auth(staffToken, { type: 'bearer' })
        .send(input).expect(403);
      store.tables.user_role_assignments[0].app_roles.name = 'IT Manager';
      store.tables.user_role_assignments[0].app_roles.allowed_modules.push('it-management');
      const response = await request(app).post(`${prefix}/storage/upload-url`).auth(staffToken, { type: 'bearer' })
        .send(input).expect(200);
      expect(response.body.data.key).toBe(key);
      expect(upload).toHaveBeenCalledTimes(1);
      expect(upload).toHaveBeenCalledWith(key, input.contentType);
    } finally {
      env.S3_ASSET_PHOTO_PREFIX = previous;
    }
  });

  test('storage key traversal is rejected before storage operations', async () => {
    const upload = jest.spyOn(storageService, 'createUploadUrl');
    await request(app).post(`${prefix}/storage/upload-url`).auth(staffToken, { type: 'bearer' })
      .send({ key: 'documents/../private.pdf', contentType: 'application/pdf' }).expect(400);
    expect(upload).not.toHaveBeenCalled();
  });

  test('employee object retrieval permits the owner and rejects another employee', async () => {
    const download = jest.spyOn(storageService, 'createDownloadUrl').mockImplementation(async key => ({ downloadUrl: `https://storage.example.invalid/${key}`, key }));
    await request(app).post(`${prefix}/storage/download-url`).auth(staffToken, { type: 'bearer' })
      .send({ key: `employees/${employeeId}/resumes/resume.pdf` }).expect(200);
    await request(app).post(`${prefix}/storage/download-url`).auth(staffToken, { type: 'bearer' })
      .send({ key: `employees/${colleagueId}/resumes/resume.pdf` }).expect(403);
    expect(download).toHaveBeenCalledTimes(1);
  });
});
