import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://unused:unused@127.0.0.1:1/reference_tools_http_test');
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
const { updateScheduleSettings } = await import('../reference/services/reference-schedule.service.js');
const branchId = randomUUID();
const employeeId = randomUUID();
let staffToken;
let noAccessToken;

afterAll(() => cacheService.clear());
beforeEach(async () => {
  jest.restoreAllMocks();
  store.reset();
  cacheService.clear();
  const email = 'lookup-user@example.invalid';
  store.tables.employees.push({ id: employeeId, email, branch_id: branchId, role: 'STAFF', status: 'active', deleted_at: null, first_name: 'Test', last_name: 'User' });
  store.tables.user_role_assignments.push({
    user_id: employeeId, email, deleted_at: null,
    app_roles: { name: 'Lookup User', branch_id: branchId, is_admin: false, allowed_modules: ['tools'] },
  });
  staffToken = (await tokenService.createSession({ id: employeeId, email })).accessToken;
  noAccessToken = (await tokenService.createSession({ id: randomUUID(), email: 'no-access@example.invalid' })).accessToken;
});

describe('schedule settings', () => {
  test.each(['branch', 'work-location'])('updates validated settings for %s', async scope => {
    if (scope === 'work-location') store.prisma.work_locations = { update: jest.fn() };
    const model = scope === 'branch' ? store.prisma.branches : store.prisma.work_locations;
    const update = jest.spyOn(model, 'update').mockResolvedValue({ id: branchId });
    await updateScheduleSettings(scope, branchId, {
      work_start_time: '08:30', late_grace_minutes: 0, is_four_punch_enabled: false,
    });
    expect(update).toHaveBeenCalledWith({ where: { id: branchId }, data: {
      work_start_time: new Date('1970-01-01T08:30:00.000Z'), late_grace_minutes: 0, is_four_punch_enabled: false,
    } });
  });

  test.each([
    [{ work_start_time: '25:00' }, 'Invalid time value for work_start_time'],
    [{ late_grace_minutes: 1441 }, 'Invalid minute value for late_grace_minutes'],
    [{ is_four_punch_enabled: 'false' }, 'Invalid boolean value for is_four_punch_enabled'],
    [{ unknown: true }, 'Unsupported branch schedule setting: unknown'],
    [{}, 'At least one schedule setting is required'],
  ])('rejects invalid settings before updating', async (settings, message) => {
    const update = jest.spyOn(store.prisma.branches, 'update');
    await expect(updateScheduleSettings('branch', branchId, settings)).rejects.toThrow(message);
    expect(update).not.toHaveBeenCalled();
  });
});

describe.each(['/api', '/api/v1'])('%s reference and tools', prefix => {
  test.each([
    ['GET', '/reference/branches'], ['GET', '/reference/departments'], ['GET', '/reference/positions'],
    ['GET', '/reference/employee-types'], ['GET', '/reference/employee-levels'], ['GET', '/reference/contract-types'],
    ['GET', '/reference/leave-types'], ['GET', '/reference/holidays'], ['GET', '/reference/shifts'],
    ['GET', '/reference/work-locations'], ['POST', '/reference/resolve-user-ids'], ['GET', '/tools'],
    ['POST', `/tools/${1}/assignments`], ['PATCH', '/tools/assignments/1/revoke'], ['PATCH', '/tools/1/status'],
  ])('%s %s remains mounted and authenticated', async (method, path) => {
    await request(app)[method.toLowerCase()](`${prefix}${path}`).expect(401);
  });

  test('department lookup honors the requested branch filter and sorted results', async () => {
    store.tables.departments.push(
      { id: randomUUID(), name: 'Zeta', branch_id: branchId, deleted_at: null },
      { id: randomUUID(), name: 'Alpha', branch_id: branchId, deleted_at: null },
      { id: randomUUID(), name: 'Other', branch_id: randomUUID(), deleted_at: null },
    );
    const response = await request(app).get(`${prefix}/reference/departments?branchId=${branchId}`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(response.body.data.map(row => row.name)).toEqual(['Alpha', 'Zeta']);
  });

  test('tools list enforces module access and returns branch tool data', async () => {
    await request(app).get(`${prefix}/tools`).auth(noAccessToken, { type: 'bearer' }).expect(403);
    store.tables.tools.push({ id: 1n, name: 'Laptop', branch_id: null, status: 'active' });
    const response = await request(app).get(`${prefix}/tools`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(response.body.data.tools).toEqual([{ id: 1, name: 'Laptop', branch_id: null, status: 'active' }]);
    expect(response.body.data.employees.map(row => row.id)).toEqual([employeeId]);
  });
});
