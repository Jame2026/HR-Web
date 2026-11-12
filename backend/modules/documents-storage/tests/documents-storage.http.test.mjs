import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://unused:unused@127.0.0.1:1/documents_storage_http_test');
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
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
  store.tables.employees.push({ id: employeeId, email, branch_id: branchId, role: 'STAFF', deleted_at: null });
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
