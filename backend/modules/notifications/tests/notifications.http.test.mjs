import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://127.0.0.1:1/notifications_http_test');
process.env.TELEGRAM_WEBHOOK_SECRET = '';
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
const branchId = randomUUID();
const employeeId = randomUUID();
let staffToken;

afterAll(() => cacheService.clear());
beforeEach(async () => {
  jest.restoreAllMocks();
  store.reset();
  cacheService.clear();
  const email = 'notifications-reader@example.invalid';
  store.tables.employees.push({ id: employeeId, email, branch_id: branchId, role: 'STAFF', status: 'active', deleted_at: null });
  store.tables.user_role_assignments.push({
    user_id: employeeId, email, deleted_at: null,
    app_roles: { name: 'Notification Reader', branch_id: branchId, is_admin: false, allowed_modules: ['notifications', 'announcements'] },
  });
  staffToken = (await tokenService.createSession({ id: employeeId, email })).accessToken;
});

describe.each(['/api', '/api/v1'])('%s notifications and announcements', prefix => {
  test.each([
    ['GET', '/notifications'], ['POST', '/notifications'], ['PUT', '/notifications/fcm-token'],
    ['PATCH', `/notifications/${randomUUID()}/read`], ['POST', '/notifications/read'], ['POST', '/notifications/delete'],
    ['GET', `/announcements?branchId=${branchId}`], ['GET', '/announcements/acknowledgements'], ['GET', '/announcements/urgent'],
    ['POST', '/announcements'], ['PATCH', `/announcements/${randomUUID()}`], ['POST', `/announcements/${randomUUID()}/view`],
    ['PATCH', `/announcements/${randomUUID()}/pin`], ['DELETE', `/announcements/${randomUUID()}`],
    ['POST', `/announcements/${randomUUID()}/acknowledge`],
    ['GET', '/notifications/telegram/enabled'], ['POST', '/notifications/telegram/send'],
  ])('%s %s remains mounted and authenticated', async (method, path) => {
    await request(app)[method.toLowerCase()](`${prefix}${path}`).expect(401);
  });

  test('Telegram webhook remains public and reports an unconfigured secret', async () => {
    const response = await request(app).post(`${prefix}/notifications/telegram/webhook`).send({}).expect(503);
    expect(response.body).toEqual({ success: false, message: 'Telegram webhook is not configured' });
  });

  test('notification list keeps branch and personal visibility', async () => {
    store.tables.notifications.push(
      { id: randomUUID(), title: 'Global', recipient_user_id: null, branch_id: null, created_at: new Date('2026-01-03T00:00:00Z') },
      { id: randomUUID(), title: 'My notification', recipient_user_id: employeeId, branch_id: null, created_at: new Date('2026-01-02T00:00:00Z') },
      { id: randomUUID(), title: 'Branch notification', recipient_user_id: null, branch_id: branchId, created_at: new Date('2026-01-01T00:00:00Z') },
      { id: randomUUID(), title: 'Other branch', recipient_user_id: null, branch_id: randomUUID(), created_at: new Date('2025-12-31T00:00:00Z') },
    );
    const response = await request(app).get(`${prefix}/notifications`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(response.body.data.map(row => row.title).sort()).toEqual(['Branch notification', 'Global', 'My notification']);
  });

  test('announcement list remains branch scoped', async () => {
    store.tables.announcements.push(
      { id: randomUUID(), title: 'Branch', branch_id: branchId, visible_to: 'all', deleted_at: null, published_at: new Date('2026-01-02T00:00:00Z') },
      { id: randomUUID(), title: 'Other branch', branch_id: randomUUID(), visible_to: 'all', deleted_at: null, published_at: new Date('2026-01-01T00:00:00Z') },
    );
    const response = await request(app).get(`${prefix}/announcements?branchId=${branchId}`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(response.body.data.map(row => row.title)).toEqual(['Branch']);
  });
});
