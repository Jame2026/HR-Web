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
    ['POST', '/it/tickets/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/status'],
    ['DELETE', '/it/tickets/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
    ['GET', '/it/management-data'],
    ['POST', '/it/assets'],
    ['POST', '/it/assets/assign-by-tags'],
    ['POST', '/it/assets/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/return'],
    ['GET', '/it/assets/categories'],
    ['PUT', '/it/assets/categories'],
    ['PUT', '/it/assets/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
    ['DELETE', '/it/assets/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
  ])('%s %s remains mounted and requires authentication', async (method, path) => {
    await request(app)[method.toLowerCase()](prefix + path).send({}).expect(401);
  });

  test('ticket creation, status transition and soft deletion preserve the lifecycle', async () => {
    const create = await request(app).post(`${prefix}/it/tickets`).auth(staffToken, { type: 'bearer' })
      .send({ title: 'Laptop setup', requester_name: 'A Staff Member', priority: 'high', category: 'hardware', description: 'New starter', branch_id: branchId }).expect(201);
    const id = create.body.data.id;
    expect(create.body.data.status).toBe('open');

    const update = await request(app).post(`${prefix}/it/tickets/${id}/status`).auth(staffToken, { type: 'bearer' })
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

describe.each(['/api', '/api/v1'])('%s asset lifecycle', prefix => {
  const asset = (overrides = {}) => {
    const row = { id: randomUUID(), name: 'Laptop', asset_tag: randomUUID(), branch_id: branchId,
      employee_id: null, status: 'inventory', deleted_at: null, condition: 'New', ...overrides };
    store.tables.it_assets.push(row);
    return row;
  };
  const send = (method, path, body = {}) => request(app)[method](`${prefix}/it/${path}`)
    .auth(staffToken, { type: 'bearer' }).send(path.endsWith('/return') ? { expected_employee_id: employeeId, ...body } : body);

  test('register, assign, return and delete persist real lifecycle history', async () => {
    const created = await send('post', 'assets', { name: 'Laptop', branch_id: branchId }).expect(201);
    const id = created.body.data.id;
    await send('post', 'assets/assign-by-tags', { employee_id: employeeId, asset_tags: [created.body.data.asset_tag] }).expect(200);
    expect(store.tables.it_assets[0]).toMatchObject({ status: 'active', employee_id: employeeId });
    await send('post', `assets/${id}/return`).expect(200);
    expect(store.tables.it_assets[0]).toMatchObject({ status: 'inventory', employee_id: null });
    await send('delete', `assets/${id}`).expect(200);
    const report = await request(app).get(`${prefix}/it/management-data?branchId=${branchId}`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(report.body.data.assets).toEqual([]);
    const history = report.body.data.history;
    expect(history.map(event => event.action).sort()).toEqual(['Assigned', 'Created', 'Deleted', 'Returned']);
    const assigned = history.find(event => event.action === 'Assigned');
    const returned = history.find(event => event.action === 'Returned');
    expect(assigned.actor_name).toBe('it-staff@example.invalid');
    expect(returned.metadata.assignment_id).toBe(assigned.metadata.assignment_id);
    expect(returned.metadata.assigned_at).toBe(assigned.metadata.assigned_at);
    expect(returned.metadata.employee_id).toBe(employeeId);
  });

  test.each(['maintenance', 'retired', 'active'])('rejects assigning a %s asset and rolls back the whole batch', async status => {
    const available = asset();
    const unavailable = asset({ status, employee_id: status === 'active' ? randomUUID() : null });
    await send('post', 'assets/assign-by-tags', { employee_id: employeeId, asset_tags: [available.asset_tag, unavailable.asset_tag] }).expect(409);
    expect(store.tables.it_assets.find(row => row.id === available.id).employee_id).toBeNull();
    expect(store.tables.audit_logs).toHaveLength(0);
  });

  test('rejects missing and ambiguous tags without partial assignments', async () => {
    const available = asset();
    await send('post', 'assets/assign-by-tags', { employee_id: employeeId, asset_tags: [available.asset_tag, 'missing'] }).expect(409);
    asset({ asset_tag: available.asset_tag });
    await send('post', 'assets/assign-by-tags', { employee_id: employeeId, asset_tags: [available.asset_tag] }).expect(409);
    expect(store.tables.it_assets.every(row => row.employee_id === null)).toBe(true);
  });

  test('rejects direct reassignment, assigned asset transfers and deletion', async () => {
    const current = asset({ employee_id: employeeId, status: 'active' });
    const otherId = randomUUID();
    store.tables.employees.push({ id: otherId, branch_id: branchId, deleted_at: null });
    await send('put', `assets/${current.id}`, { employee_id: otherId }).expect(409);
    await send('put', `assets/${current.id}`, { status: 'maintenance' }).expect(400);
    await send('delete', `assets/${current.id}`).expect(409);
    expect(store.tables.it_assets[0].employee_id).toBe(employeeId);
  });

  test('stale metadata edits cannot silently return a newly assigned asset', async () => {
    const current = asset({ employee_id: employeeId, status: 'active' });
    await send('post', `assets/${current.id}/return`, { expected_employee_id: randomUUID() }).expect(409);
    await send('put', `assets/${current.id}`, { name: 'Renamed' }).expect(200);
    expect(store.tables.it_assets[0]).toMatchObject({ employee_id: employeeId, status: 'active', name: 'Renamed' });
    await send('put', `assets/${current.id}`, { name: 'Old form', employee_id: null, status: 'inventory' }).expect(400);
    expect(store.tables.it_assets[0].employee_id).toBe(employeeId);
  });

  test('return rejects inventory and another branch, and legacy dates remain unknown', async () => {
    const inventory = asset();
    await send('post', `assets/${inventory.id}/return`).expect(409);
    const foreign = asset({ branch_id: randomUUID(), employee_id: employeeId, status: 'active' });
    await send('post', `assets/${foreign.id}/return`).expect(403);
    const legacy = asset({ employee_id: employeeId, status: 'active' });
    await send('post', `assets/${legacy.id}/return`).expect(200);
    expect(store.tables.audit_logs[0].metadata.assigned_at).toBeNull();
  });

  test('failure to record history rolls back asset changes', async () => {
    const current = asset();
    store.failAudit();
    await send('post', 'assets/assign-by-tags', { employee_id: employeeId, asset_tags: [current.asset_tag] }).expect(500);
    expect(store.tables.it_assets[0].employee_id).toBeNull();
  });

  test('conditional update prevents overwriting an assignment that changed concurrently', async () => {
    const current = asset();
    store.prisma.it_assets.updateMany.mockResolvedValueOnce({ count: 0 });
    await send('post', 'assets/assign-by-tags', { employee_id: employeeId, asset_tags: [current.asset_tag] }).expect(409);
    expect(store.tables.audit_logs).toHaveLength(0);
  });

  test('categories persist across requests and reject stale updates and foreign branches', async () => {
    await send('put', 'assets/categories', { branch_id: branchId, version: null, categories: [{ name: '' }] }).expect(400);
    const categories = [{ id: 'custom', name: 'Custom laptop', subType: 'Hardware', trackingBadges: [], keywords: [] }];
    const save = await send('put', 'assets/categories', { branch_id: branchId, version: null, categories }).expect(200);
    const loaded = await request(app).get(`${prefix}/it/assets/categories?branchId=${branchId}`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(loaded.body.data).toEqual(save.body.data);
    await send('put', 'assets/categories', { branch_id: branchId, version: null, categories: [] }).expect(409);
    await send('put', 'assets/categories', { branch_id: randomUUID(), version: null, categories }).expect(403);
    const report = await request(app).get(`${prefix}/it/management-data?branchId=${branchId}`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(report.body.data.categories).toEqual(categories);
    await send('put', 'assets/categories', { branch_id: branchId, version: save.body.data.version, categories: [] }).expect(200);
  });
});
