import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://127.0.0.1:1/it_management_http_test');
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
  const email = 'it-staff@example.invalid';
  store.tables.employees.push({ id: employeeId, email, branch_id: branchId, role: 'STAFF', deleted_at: null, status: 'active' });
  store.tables.branches.push({ id: branchId, name: 'North', deleted_at: null });
  store.tables.user_role_assignments.push({
    user_id: employeeId, email, deleted_at: null,
    app_roles: { name: 'IT Manager', branch_id: branchId, is_admin: false, allowed_modules: ['it_management', 'it-management'] },
  });
  staffToken = (await tokenService.createSession({ id: employeeId, email })).accessToken;
});

describe.each(['/api', '/api/v1'])('%s IT management', prefix => {
  test.each([
    ['POST', '/it/tickets'],
    ['PATCH', '/it/tickets/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/status'],
    ['DELETE', '/it/tickets/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
    ['GET', '/it/management-data'],
    ['POST', '/it/assets'],
    ['POST', '/it/assets/assign-by-tags'],
    ['PATCH', '/it/assets/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
    ['DELETE', '/it/assets/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
  ])('%s %s remains mounted and requires authentication', async (method, path) => {
    await request(app)[method.toLowerCase()](prefix + path).send({}).expect(401);
  });

  test('ticket creation, status transition and soft deletion preserve the lifecycle', async () => {
    const create = await request(app).post(`${prefix}/it/tickets`).auth(staffToken, { type: 'bearer' })
      .send({ title: 'Laptop setup', requester_name: 'A Staff Member', priority: 'high', category: 'hardware', description: 'New starter', branch_id: branchId }).expect(201);
    const id = create.body.data.id;
    expect(create.body.data.status).toBe('open');

    const update = await request(app).patch(`${prefix}/it/tickets/${id}/status`).auth(staffToken, { type: 'bearer' })
      .send({ status: 'resolved' }).expect(200);
    expect(update.body.data.status).toBe('resolved');
    expect(update.body.data.resolved_at).toBeTruthy();

    await request(app).delete(`${prefix}/it/tickets/${id}`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(store.tables.it_tickets[0].deleted_at).toBeInstanceOf(Date);
  });

  test('ticket submission and reporting require the IT management module', async () => {
    store.tables.user_role_assignments[0].app_roles.allowed_modules = [];
    const ticket = await request(app).post(`${prefix}/it/tickets`).auth(staffToken, { type: 'bearer' })
      .send({ title: 'Laptop setup', requester_name: 'A Staff Member', priority: 'high', category: 'hardware', branch_id: branchId });
    const report = await request(app).get(`${prefix}/it/management-data`).auth(staffToken, { type: 'bearer' });
    expect(ticket.status).toBe(403);
    expect(report.status).toBe(403);
  });

  test('management report returns the authorized branch collections', async () => {
    store.tables.it_assets.push({ id: randomUUID(), name: 'Laptop', branch_id: branchId, deleted_at: null });
    store.tables.it_tickets.push({ id: randomUUID(), title: 'Setup', branch_id: branchId, deleted_at: null });
    const response = await request(app).get(`${prefix}/it/management-data?branchId=${branchId}`)
      .auth(staffToken, { type: 'bearer' }).expect(200);
    expect(response.body.data.branches).toHaveLength(1);
    expect(response.body.data.assets).toHaveLength(1);
    expect(response.body.data.tickets).toHaveLength(1);
  });
});
