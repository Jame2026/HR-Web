import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://127.0.0.1:1/system_http_test');
const store = createStore();
store.prisma.$queryRaw.mockResolvedValue([]);
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
const branchId = randomUUID();
const staffId = randomUUID();
const adminId = randomUUID();
const superAdminId = randomUUID();
let staffToken;
let adminToken;
let superAdminToken;

afterAll(() => cacheService.clear());
beforeEach(async () => {
  jest.restoreAllMocks();
  store.reset();
  cacheService.clear();
  const staffEmail = 'system-staff@example.invalid';
  const adminEmail = 'system-admin@example.invalid';
  const superAdminEmail = 'system-super-admin@example.invalid';
  store.tables.employees.push(
    { id: staffId, email: staffEmail, branch_id: branchId, role: 'STAFF', status: 'active', deleted_at: null },
    { id: adminId, email: adminEmail, branch_id: null, role: 'ADMIN', status: 'active', deleted_at: null },
    { id: superAdminId, email: superAdminEmail, branch_id: null, role: 'SUPER_ADMIN', status: 'active', deleted_at: null },
  );
  store.tables.user_role_assignments.push(
    { user_id: staffId, email: staffEmail, deleted_at: null, app_roles: { name: 'Staff', branch_id: branchId, is_admin: false, allowed_modules: ['announcements'] } },
    { user_id: adminId, email: adminEmail, deleted_at: null, app_roles: { name: 'Global Admin', branch_id: null, is_admin: true, allowed_modules: ['settings', 'audit-log'] } },
    { user_id: superAdminId, email: superAdminEmail, deleted_at: null, app_roles: { name: 'Super Admin', branch_id: null, is_admin: true, allowed_modules: ['*'] } },
  );
  staffToken = (await tokenService.createSession({ id: staffId, email: staffEmail })).accessToken;
  adminToken = (await tokenService.createSession({ id: adminId, email: adminEmail })).accessToken;
  superAdminToken = (await tokenService.createSession({ id: superAdminId, email: superAdminEmail })).accessToken;
});

describe.each(['/api', '/api/v1'])('%s system routes', prefix => {
  test.each([
    ['GET', '/settings/system'], ['PUT', '/settings/system'], ['GET', '/settings/cache/status'],
    ['GET', '/audit-logs'], ['POST', '/audit-logs'], ['GET', '/recycle-bin'],
    ['GET', '/system/exports/business-data'],
    ['POST', `/recycle-bin/announcements/${randomUUID()}/restore`], ['DELETE', `/recycle-bin/announcements/${randomUUID()}`],
  ])('%s %s requires authentication', async (method, path) => {
    await request(app)[method.toLowerCase()](`${prefix}${path}`).expect(401);
  });

  test('business-data export is restricted to super administrators', async () => {
    const { BusinessDataExportService } = await import('../data-export/services/business-data-export.service.js');
    const streamJson = jest.spyOn(BusinessDataExportService.prototype, 'streamJson').mockImplementation(async function* () {
      yield '{"metadata":{"tableCount":1},"data":{"employees":[]}}';
    });

    await request(app).get(`${prefix}/system/exports/business-data`).auth(staffToken, { type: 'bearer' }).expect(403);
    await request(app).get(`${prefix}/system/exports/business-data`).auth(adminToken, { type: 'bearer' }).expect(403);
    const response = await request(app).get(`${prefix}/system/exports/business-data`).auth(superAdminToken, { type: 'bearer' }).expect(200);

    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.headers['content-disposition']).toMatch(/^attachment; filename="hrmsystem-business-data-.*\.json"$/);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body.data).toEqual({ employees: [] });
    expect(streamJson).toHaveBeenCalledTimes(1);
    expect(store.tables.audit_logs).toEqual(expect.arrayContaining([
      expect.objectContaining({ module: 'system', action: 'exported', entity_type: 'business_data_export', actor_role: 'Super Admin' }),
    ]));
  });

  test('public information and contact remain unauthenticated', async () => {
    const info = await request(app).get(`${prefix}/public/info`).expect(200);
    expect(info.body.data.system).toBe('HRSystem Enterprise');
    const contact = await request(app).post(`${prefix}/public/contact`).send({ name: 'Visitor', email: 'visitor@example.invalid', message: 'Please contact me' }).expect(200);
    expect(contact.body.data).toMatchObject({ received: true, sender: 'visitor@example.invalid' });
  });

  test('system settings keep company-wide write restrictions and secret masking', async () => {
    store.tables.system_settings.push(
      { key: 'smtp_password', value: 'stored-secret', type: 'string', updated_at: new Date() },
      { key: 'company_name', value: 'Example Ltd', type: 'string', updated_at: new Date() },
    );
    const denied = await request(app).put(`${prefix}/settings/system`).auth(staffToken, { type: 'bearer' })
      .send({ entries: [{ key: 'company_name', value: 'Changed' }] }).expect(403);
    expect(denied.body.success).toBe(false);
    const read = await request(app).get(`${prefix}/settings/system?keys=smtp_password,company_name`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(read.body.data).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'smtp_password', value: '', is_set: true }),
      expect.objectContaining({ key: 'company_name', value: 'Example Ltd' }),
    ]));
    await request(app).put(`${prefix}/settings/system`).auth(adminToken, { type: 'bearer' })
      .send({ entries: [{ key: 'company_name', value: 'Updated Ltd' }, { key: 'smtp_password', value: '' }] }).expect(200);
    expect(store.tables.system_settings.find(row => row.key === 'company_name').value).toBe('Updated Ltd');
    expect(store.tables.system_settings.find(row => row.key === 'smtp_password').value).toBe('stored-secret');
  });

  test('audit listing is empty without access and visible to an authorized role', async () => {
    store.tables.audit_logs.push({ id: randomUUID(), module: 'settings', branch_id: null, action: 'updated', created_at: new Date() });
    const denied = await request(app).get(`${prefix}/audit-logs`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(denied.body.data).toEqual([]);
    const allowed = await request(app).get(`${prefix}/audit-logs?module=settings`).auth(adminToken, { type: 'bearer' }).expect(200);
    expect(allowed.body.data.map(row => row.action)).toEqual(['updated']);
  });

  test('recycle-bin blocks access outside the matching module scope', async () => {
    const response = await request(app).post(`${prefix}/recycle-bin/it_assets/${randomUUID()}/restore`)
      .auth(staffToken, { type: 'bearer' }).expect(403);
    expect(response.status).toBe(403);
  });

  test('recycle-bin restore and permanent delete retain their data effects', async () => {
    const restoreId = randomUUID();
    const purgeId = randomUUID();
    const deletedAt = new Date(Date.now() - 5000);
    store.tables.announcements.push(
      { id: restoreId, branch_id: branchId, deleted_at: deletedAt, deleted_by: 'staff@example.invalid' },
      { id: purgeId, branch_id: null, deleted_at: deletedAt, deleted_by: 'admin@example.invalid' },
    );
    await request(app).post(`${prefix}/recycle-bin/announcements/${restoreId}/restore`)
      .auth(staffToken, { type: 'bearer' }).expect(200);
    expect(store.tables.announcements.find(row => row.id === restoreId)).toMatchObject({ deleted_at: null, deleted_by: null });
    await request(app).delete(`${prefix}/recycle-bin/announcements/${purgeId}`)
      .auth(adminToken, { type: 'bearer' }).expect(200);
    expect(store.tables.announcements.some(row => row.id === purgeId)).toBe(false);
    expect(store.tables.audit_logs).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: 'updated', entity_id: restoreId, description: `Restored announcements ${restoreId}` }),
      expect.objectContaining({ action: 'deleted', entity_id: purgeId, description: `Permanently deleted announcements ${purgeId}` }),
    ]));
  });

  test('health and readiness remain reachable from API mounts', async () => {
    await request(app).get(`${prefix}/health`).expect(200);
    await request(app).get(`${prefix}/health/ready`).expect(200);
  });
});

test('root health mount remains available for deployment probes', async () => {
  await request(app).get('/health').expect(200);
  await request(app).get('/health/ready').expect(200);
});
