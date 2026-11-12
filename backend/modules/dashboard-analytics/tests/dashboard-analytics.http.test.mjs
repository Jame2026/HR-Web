import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://unused:unused@127.0.0.1:1/dashboard_analytics_http_test');
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
const branchId = randomUUID();
const employeeId = randomUUID();
let staffToken;
let noProfileToken;

afterAll(() => cacheService.clear());
beforeEach(async () => {
  jest.restoreAllMocks();
  store.reset();
  cacheService.clear();
  const email = 'report-reader@example.invalid';
  store.tables.employees.push({ id: employeeId, email, branch_id: branchId, role: 'STAFF', status: 'active', department: 'Engineering', deleted_at: null });
  store.tables.user_role_assignments.push({
    user_id: employeeId, email, deleted_at: null,
    app_roles: { name: 'Report Reader', branch_id: branchId, is_admin: false, allowed_modules: ['reports'] },
  });
  staffToken = (await tokenService.createSession({ id: employeeId, email })).accessToken;
  noProfileToken = (await tokenService.createSession({ id: randomUUID(), email: 'no-profile@example.invalid' })).accessToken;
});

describe.each(['/api', '/api/v1'])('%s dashboard and analytics', prefix => {
  test.each([
    '/dashboard/me',
    '/dashboard/company',
    '/analytics/report-filters',
    '/analytics/attendance-records',
    '/analytics/report-expenses',
    '/analytics/report-candidates',
    '/analytics/report-leaves',
    '/analytics/report-payroll',
    '/analytics/report-headcount',
    '/analytics/report-onboarding',
    '/analytics/report-onboarding-tasks',
    '/analytics/report-work-logs',
    `/analytics/branch?branchId=${branchId}`,
  ])('%s remains mounted and requires authentication', async path => {
    await request(app).get(`${prefix}${path}`).expect(401);
  });

  test('self-service dashboard keeps its empty-profile response shape', async () => {
    const response = await request(app).get(`${prefix}/dashboard/me`).auth(noProfileToken, { type: 'bearer' }).expect(200);
    expect(response.body.data).toEqual({ employee: null, leaveRequests: [], attendance: null, announcements: [] });
  });

  test('analytics filters stay scoped to the caller branch', async () => {
    const response = await request(app).get(`${prefix}/analytics/report-filters`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(response.body.data).toEqual({ departments: ['Engineering'] });
  });

  test('analytics rejects an inverted date range before querying reports', async () => {
    await request(app).get(`${prefix}/analytics/attendance-records?dateFrom=2026-12-31&dateTo=2026-01-01`)
      .auth(staffToken, { type: 'bearer' }).expect(400);
  });
});
