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
