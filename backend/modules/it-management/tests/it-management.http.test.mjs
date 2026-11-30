import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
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
    ['POST', '/it/assets/assign'],
    ['POST', '/it/assets/assign-batch'],
    ['POST', '/it/assets/return-batch'],
    ['PUT', '/it/assets/records/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
    ['DELETE', '/it/assets/records/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
    ['POST', '/it/assets/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/return'],
    ['GET', '/it/assets/categories'],
    ['GET', '/it/assets/conditions'],
    ['GET', '/it/assets/category-types'],
    ['GET', '/it/assets/mine'],
    ['GET', '/it/assets/mine/returns'],
    ['GET', '/it/assets/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/details'],
    ['PUT', '/it/assets/categories'],
    ['PUT', '/it/assets/conditions'],
    ['PUT', '/it/assets/category-types'],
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

  test('management details include purchase data and enforce branch access', async () => {
    const ownId = randomUUID();
    const foreignId = randomUUID();
    store.tables.it_assets.push(
      { id: ownId, name: 'Office laptop', employee_id: employeeId, branch_id: branchId, status: 'active', deleted_at: null, price: 999, description: 'Includes charger' },
      { id: foreignId, name: 'Foreign laptop', employee_id: null, branch_id: randomUUID(), status: 'inventory', deleted_at: null },
    );
    const response = await request(app).get(`${prefix}/it/assets/${ownId}/details`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(response.body.data).toMatchObject({ id: ownId, price: 999, description: 'Includes charger' });
    await request(app).get(`${prefix}/it/assets/${foreignId}/details`).auth(staffToken, { type: 'bearer' }).expect(403);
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

  const booking = item => ({ asset_id: item.id, date: '2026-01-01', remark: 'Equipment handover', assign_for: 'Half Day', to_date_never: false, to_date: '2026-01-02' });
  test('employee-first batch assignment and return persist schedule metadata for every selected asset', async () => {
    const items = [asset(), asset()];
    await send('post', 'assets/assign-batch', { employee_id: employeeId, assignments: items.map(booking) }).expect(200);
    const assignments = store.tables.audit_logs.filter(event => event.action === 'Assigned');
    expect(assignments).toHaveLength(2);
    expect(assignments.every(event => event.metadata.assign_for === 'Half Day' && event.metadata.to_date === '2026-01-02' && event.metadata.effective_date === '2026-01-01' && event.metadata.remark === 'Equipment handover')).toBe(true);
    await send('post', 'assets/return-batch', { employee_id: employeeId, date: '2026-01-02', remark: 'Received', assets: assignments.map(event => ({ asset_id: event.entity_id, expected_assignment_id: event.metadata.assignment_id })) }).expect(200);
    expect(store.tables.it_assets.every(item => item.employee_id === null && item.status === 'inventory')).toBe(true);
    const returns = store.tables.audit_logs.filter(event => event.action === 'Returned');
    expect(returns).toHaveLength(2);
    expect(returns.every(event => event.metadata.remark === 'Received' && event.metadata.assign_for === 'Half Day' && event.metadata.to_date === '2026-01-02')).toBe(true);
    expect((await send('get', 'assets/mine').expect(200)).body.data).toEqual([]);
    const history = (await send('get', 'assets/mine/returns').expect(200)).body.data;
    expect(history).toHaveLength(2);
    expect(history.every(record => record.return_record.returned_at === '2026-01-02' && record.return_record.assigned_at?.slice(0, 10) === '2026-01-01' && record.return_record.remark === 'Received')).toBe(true);
    await send('put', `assets/records/${assignments[0].id}`, { expected_revision: assignments[0].id, date: '2025-12-31', remark: 'Corrected assignment date' }).expect(200);
    const corrected = (await send('get', 'assets/mine/returns').expect(200)).body.data.find(record => record.asset_id === assignments[0].entity_id);
    expect(corrected.return_record.assigned_at).toBe('2025-12-31');
  });

  test('batch rejects invalid dates, empty remarks, duplicate assets and foreign branches', async () => {
    const item = asset();
    for (const change of [{ date: '2026-01-03' }, { remark: '  ' }, { to_date: null }, { to_date_never: true }]) {
      await send('post', 'assets/assign-batch', { employee_id: employeeId, assignments: [{ ...booking(item), ...change }] }).expect(400);
    }
    await send('post', 'assets/assign-batch', { employee_id: employeeId, assignments: [booking(item), booking(item)] }).expect(400);
    const foreign = asset({ branch_id: randomUUID() });
    await send('post', 'assets/assign-batch', { employee_id: employeeId, assignments: [booking(item), booking(foreign)] }).expect(403);
    expect(store.tables.audit_logs).toHaveLength(0);
  });

  test('batch assignment rolls back all assets when one was already assigned, including to the same employee', async () => {
    const available = asset();
    const occupied = asset({ employee_id: employeeId, status: 'active' });
    await send('post', 'assets/assign-batch', { employee_id: employeeId, assignments: [booking(available), booking(occupied)] }).expect(409);
    expect(store.tables.it_assets.find(item => item.id === available.id).employee_id).toBeNull();
    expect(store.tables.audit_logs).toHaveLength(0);
  });

  test('batch return rejects stale cycles and invalid dates without partial returns', async () => {
    const items = [asset(), asset()];
    await send('post', 'assets/assign-batch', { employee_id: employeeId, assignments: items.map(item => ({ ...booking(item), to_date_never: true, to_date: null })) }).expect(200);
    const assigned = store.tables.audit_logs.filter(event => event.action === 'Assigned');
    const body = { employee_id: employeeId, date: '2026-01-02', remark: 'Received', assets: assigned.map(event => ({ asset_id: event.entity_id, expected_assignment_id: event.metadata.assignment_id })) };
    await send('post', 'assets/return-batch', { ...body, assets: [body.assets[0], { ...body.assets[1], expected_assignment_id: randomUUID() }] }).expect(409);
    await send('post', 'assets/return-batch', { ...body, date: '2025-12-31' }).expect(400);
    expect(store.tables.it_assets.every(item => item.employee_id === employeeId)).toBe(true);
    expect(store.tables.audit_logs.filter(event => event.action === 'Returned')).toHaveLength(0);
  });

  test.each(['deleted', 'transferred'])('batch return accepts outstanding assets for a %s employee', async state => {
    const item = asset({ employee_id: employeeId, status: 'active' });
    Object.assign(store.tables.employees[0], state === 'deleted' ? { deleted_at: new Date() } : { branch_id: randomUUID() });
    await send('post', 'assets/return-batch', { employee_id: employeeId, date: '2026-01-02', remark: 'Offboarding receipt', assets: [{ asset_id: item.id, expected_assignment_id: null }] }).expect(200);
    expect(store.tables.it_assets[0]).toMatchObject({ employee_id: null, status: 'inventory' });
  });

  test('legacy return snapshot cannot close a newer assignment and batch audit failure rolls back', async () => {
    const item = asset();
    await send('post', 'assets/assign-batch', { employee_id: employeeId, assignments: [booking(item)] }).expect(200);
    await send('post', 'assets/return-batch', { employee_id: employeeId, date: '2026-01-02', remark: 'Stale legacy receipt', assets: [{ asset_id: item.id, expected_assignment_id: null }] }).expect(409);
    const assigned = store.tables.audit_logs[0];
    store.failAudit();
    await send('post', 'assets/return-batch', { employee_id: employeeId, date: '2026-01-02', remark: 'Receipt', assets: [{ asset_id: item.id, expected_assignment_id: assigned.metadata.assignment_id }] }).expect(500);
    expect(store.tables.it_assets[0].employee_id).toBe(employeeId);
    expect(store.tables.audit_logs.filter(event => event.action === 'Returned')).toHaveLength(0);
  });

  test('serialization failures return a conflict and connector failures hide raw SQL and rows', async () => {
    const item = asset();
    const body = { employee_id: employeeId, assignments: [booking(item)] };
    store.prisma.$transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('Transaction conflict', { code: 'P2034', clientVersion: 'test' }));
    await send('post', 'assets/assign-batch', body).expect(409);
    store.prisma.$transaction.mockRejectedValueOnce(new Prisma.PrismaClientUnknownRequestError('audit_logs_action_check: private failing row /server/path', { clientVersion: 'test' }));
    const result = await send('post', 'assets/assign-batch', body).expect(500);
    expect(result.body.message).toBe('The database could not save this change. Please contact your administrator.');
    expect(JSON.stringify(result.body)).not.toMatch(/private failing row|audit_logs_action_check|\/server\/path/);
    expect(result.body).not.toHaveProperty('stack');
  });

  test('assignment and return dates/remarks persist; record corrections and deletion preserve original audit evidence', async () => {
    const item = asset({ category: 'Electronics', serial_number: 'SN-001' });
    store.tables.system_settings.push({ key: `it_asset_categories:${branchId}`, value: JSON.stringify({ categories: [{ name: 'Electronics', subType: 'Hardware' }] }) });
    Object.assign(store.tables.employees[0], { employee_code: 'EMP-001', position: 'Engineer', basic_salary: 99999 });
    await send('post', 'assets/assign', { asset_id: item.id, employee_id: employeeId, date: '2026-01-01', remark: 'Handover note' }).expect(200);
    const assigned = store.tables.audit_logs.find(event => event.action === 'Assigned');
    expect(assigned.metadata).toMatchObject({ effective_date: '2026-01-01', remark: 'Handover note', employee_code: 'EMP-001', position: 'Engineer', serial_number: 'SN-001', asset_category: 'Electronics', asset_category_type: 'Hardware' });
    expect(assigned.metadata).not.toHaveProperty('basic_salary');
    await send('delete', `assets/records/${assigned.id}`, { expected_revision: assigned.id }).expect(409);
    const update = await send('put', `assets/records/${assigned.id}`, { expected_revision: assigned.id, date: '2026-01-02', remark: 'Corrected handover' }).expect(200);
    expect(update.body.data.metadata).toMatchObject({ record_id: assigned.id, previous_revision: assigned.id, effective_date: '2026-01-02' });
    expect(store.tables.audit_logs.find(event => event.id === assigned.id).metadata.remark).toBe('Handover note');
    await send('put', `assets/records/${assigned.id}`, { expected_revision: assigned.id, date: '2026-01-02', remark: 'Stale edit' }).expect(409);
    await send('post', `assets/${item.id}/return`, { date: '2026-01-01', expected_assignment_id: assigned.metadata.assignment_id }).expect(400);
    expect(store.tables.it_assets[0].employee_id).toBe(employeeId);
    await send('post', `assets/${item.id}/return`, { date: '2026-01-03', remark: 'Received in good order', expected_assignment_id: assigned.metadata.assignment_id }).expect(200);
    const returned = store.tables.audit_logs.find(event => event.action === 'Returned');
    expect(returned.metadata).toMatchObject({ effective_date: '2026-01-03', remark: 'Received in good order', assigned_at: '2026-01-02T00:00:00.000Z' });
    await send('put', `assets/records/${returned.id}`, { expected_revision: returned.id, date: '2026-01-01', remark: 'Invalid date' }).expect(400);
    await send('put', `assets/records/${assigned.id}`, { expected_revision: update.body.data.id, date: '2026-01-04', remark: 'Invalid date' }).expect(400);
    const revised = await send('put', `assets/records/${returned.id}`, { expected_revision: returned.id, date: '2026-01-04', remark: 'Checked receipt' }).expect(200);
    // Revisions remain correct even when the database timestamps tie.
    store.tables.audit_logs.forEach(event => { event.created_at = new Date('2026-11-20T01:00:00Z'); });
    await send('delete', `assets/records/${returned.id}`, { expected_revision: returned.id }).expect(409);
    await send('delete', `assets/records/${returned.id}`, { expected_revision: revised.body.data.id }).expect(200);
    await send('delete', `assets/records/${assigned.id}`, { expected_revision: update.body.data.id }).expect(200);
    expect(store.tables.audit_logs.some(event => event.id === assigned.id)).toBe(true);
    expect(store.tables.audit_logs.some(event => event.id === returned.id)).toBe(true);
    expect(store.tables.it_assets[0]).toMatchObject({ status: 'inventory', employee_id: null, deleted_at: null });
    const report = await request(app).get(`${prefix}/it/management-data?branchId=${branchId}`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(report.body.data.history.filter(event => event.action === 'Record Deleted')).toHaveLength(2);
  });

  test('record writes reject foreign branches and stale return cycles for the same employee', async () => {
    const item = asset();
    await send('post', 'assets/assign', { asset_id: item.id, employee_id: employeeId }).expect(200);
    const first = store.tables.audit_logs.find(event => event.action === 'Assigned');
    await send('post', `assets/${item.id}/return`, { expected_assignment_id: first.metadata.assignment_id }).expect(200);
    await send('post', 'assets/assign', { asset_id: item.id, employee_id: employeeId }).expect(200);
    await send('post', `assets/${item.id}/return`, { expected_assignment_id: first.metadata.assignment_id }).expect(409);
    expect(store.tables.it_assets[0].employee_id).toBe(employeeId);
    const current = store.tables.audit_logs.filter(event => event.action === 'Assigned').at(-1);
    await send('post', `assets/${item.id}/return`, { expected_assignment_id: current.metadata.assignment_id }).expect(200);
    const foreignId = randomUUID();
    store.tables.audit_logs.push({ ...first, id: foreignId, branch_id: randomUUID() });
    await send('put', `assets/records/${foreignId}`, { expected_revision: foreignId, date: '2026-01-01', remark: '' }).expect(403);
    await send('delete', `assets/records/${foreignId}`, { expected_revision: foreignId }).expect(403);
    await send('post', 'assets/assign', { asset_id: item.id, employee_id: randomUUID() }).expect(404);
  });

  test('default return dates cannot precede a future effective assignment', async () => {
    const item = asset();
    await send('post', 'assets/assign', { asset_id: item.id, employee_id: employeeId, date: '2999-01-01' }).expect(200);
    await send('post', `assets/${item.id}/return`).expect(400);
    expect(store.tables.it_assets[0].employee_id).toBe(employeeId);
    expect(store.tables.audit_logs.filter(event => event.action === 'Returned')).toHaveLength(0);
  });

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

  test('conditions are shared across business units, persist edits and deletions, and reject stale or duplicate writes', async () => {
    const otherBranch = randomUUID();
    const otherUser = randomUUID();
    store.tables.branches.push({ id: otherBranch, name: 'Other BU', deleted_at: null });
    store.tables.user_role_assignments.push({
      user_id: otherUser,
      email: 'bu2-cond@example.invalid',
      deleted_at: null,
      app_roles: { name: 'IT Manager', branch_id: otherBranch, is_admin: false, allowed_modules: ['it-management'] },
    });
    const otherToken = (await tokenService.createSession({ id: otherUser, email: 'bu2-cond@example.invalid' })).accessToken;
    const read = (id, tk = staffToken) =>
      request(app).get(`${prefix}/it/assets/conditions${id ? `?branchId=${id}` : ''}`).auth(tk, { type: 'bearer' });
    expect((await read(branchId).expect(200)).body.data).toEqual({ version: null, conditions: [] });
    const conditions = [{ id: 'refurbished', name: 'Refurbished', remark: 'Inspected', status: 'Active' }];
    const saved = await send('put', 'assets/conditions', { branch_id: branchId, version: null, conditions }).expect(200);
    expect((await read(branchId).expect(200)).body.data).toEqual(saved.body.data);
    expect((await read(otherBranch, otherToken).expect(200)).body.data).toEqual(saved.body.data);
    expect((await read(null, otherToken).expect(200)).body.data).toEqual(saved.body.data);
    await send('put', 'assets/conditions', { branch_id: branchId, version: null, conditions: [] }).expect(409);
    await send('put', 'assets/conditions', { branch_id: branchId, version: saved.body.data.version, conditions: [conditions[0], { ...conditions[0], id: 'duplicate', name: 'refurbished' }] }).expect(400);
    await send('put', 'assets/conditions', { branch_id: branchId, version: saved.body.data.version, conditions: [{ ...conditions[0], name: '' }] }).expect(400);
    const edited = await request(app).put(`${prefix}/it/assets/conditions`).auth(otherToken, { type: 'bearer' }).send({ version: saved.body.data.version, conditions: [{ ...conditions[0], name: 'Certified' }] }).expect(200);
    expect((await read(branchId).expect(200)).body.data.conditions[0].name).toBe('Certified');
    await send('put', 'assets/conditions', { version: edited.body.data.version, conditions: [] }).expect(200);
    expect((await read(branchId).expect(200)).body.data.conditions).toEqual([]);
  });

  test('category types are shared across business units, persist edits and deletions, and reject stale or duplicate writes', async () => {
    const otherBranch = randomUUID();
    const otherUser = randomUUID();
    store.tables.branches.push({ id: otherBranch, name: 'Other BU', deleted_at: null });
    store.tables.user_role_assignments.push({
      user_id: otherUser,
      email: 'bu2-type@example.invalid',
      deleted_at: null,
      app_roles: { name: 'IT Manager', branch_id: otherBranch, is_admin: false, allowed_modules: ['it-management'] },
    });
    const otherToken = (await tokenService.createSession({ id: otherUser, email: 'bu2-type@example.invalid' })).accessToken;
    const read = (id, tk = staffToken) =>
      request(app).get(`${prefix}/it/assets/category-types${id ? `?branchId=${id}` : ''}`).auth(tk, { type: 'bearer' });
    expect((await read(branchId).expect(200)).body.data).toEqual({ version: null, types: [] });
    const types = [{ id: 'refurbished', name: 'Refurbished', remark: 'Inspected', status: 'Active' }];
    const saved = await send('put', 'assets/category-types', { branch_id: branchId, version: null, types }).expect(200);
    expect((await read(otherBranch, otherToken).expect(200)).body.data).toEqual(saved.body.data);
    expect((await read(null, otherToken).expect(200)).body.data).toEqual(saved.body.data);
    await send('put', 'assets/category-types', { branch_id: branchId, version: null, types: [] }).expect(409);
    await send('put', 'assets/category-types', { branch_id: branchId, version: saved.body.data.version, types: [types[0], { ...types[0], id: 'duplicate', name: 'refurbished' }] }).expect(400);
    await send('put', 'assets/category-types', { branch_id: branchId, version: saved.body.data.version, types: [{ ...types[0], name: '' }] }).expect(400);
    const edited = await request(app).put(`${prefix}/it/assets/category-types`).auth(otherToken, { type: 'bearer' }).send({ version: saved.body.data.version, types: [{ ...types[0], name: 'Certified' }] }).expect(200);
    expect((await read(branchId).expect(200)).body.data.types[0].name).toBe('Certified');
    await send('put', 'assets/category-types', { version: edited.body.data.version, types: [] }).expect(200);
    expect((await read(branchId).expect(200)).body.data.types).toEqual([]);
  });

  test('categories are shared across business units, merge legacy branch settings, and keep tagging branch-scoped', async () => {
    const otherBranch = randomUUID();
    const otherUser = randomUUID();
    store.tables.branches.push({ id: otherBranch, name: 'Other BU', deleted_at: null });
    store.tables.user_role_assignments.push({
      user_id: otherUser,
      email: 'bu2-cat@example.invalid',
      deleted_at: null,
      app_roles: { name: 'IT Manager', branch_id: otherBranch, is_admin: false, allowed_modules: ['it-management'] },
    });
    const otherToken = (await tokenService.createSession({ id: otherUser, email: 'bu2-cat@example.invalid' })).accessToken;
    await send('put', 'assets/categories', { branch_id: branchId, version: null, categories: [{ name: '' }] }).expect(400);
    const categories = [{ id: 'custom', name: 'Custom laptop', subType: 'Hardware', trackingBadges: [], keywords: [] }];
    const save = await send('put', 'assets/categories', { branch_id: branchId, version: null, categories }).expect(200);
    const loaded = await request(app).get(`${prefix}/it/assets/categories?branchId=${otherBranch}`).auth(otherToken, { type: 'bearer' }).expect(200);
    expect(loaded.body.data).toEqual(save.body.data);
    await send('put', 'assets/categories', { branch_id: branchId, version: null, categories: [] }).expect(409);
    await send('put', 'assets/categories', { branch_id: otherBranch, version: save.body.data.version, categories, tagging: { version: null, settings: { propertyOf: 'OTHER', taggingMode: 'Auto', prefix: 'OT', tagSegment: 'Tag', sequenceNumber: '0001' } } }).expect(403);
    const report = await request(app).get(`${prefix}/it/management-data`).auth(staffToken, { type: 'bearer' }).expect(200);
    expect(report.body.data.categories).toEqual(categories);
    await send('put', 'assets/categories', { version: save.body.data.version, categories: [] }).expect(200);
  });
});

describe.each(['/api', '/api/v1'])('%s employee asset view', prefix => {
  const personalId = randomUUID();
  const otherEmployeeId = randomUUID();
  const inventoryId = randomUUID();
  beforeEach(() => {
    Object.assign(store.tables.user_role_assignments[0].app_roles, { name: 'Employee', category: 'employee', is_admin: false, allowed_modules: ['self-service'] });
    store.tables.employees.push({ id: otherEmployeeId, branch_id: branchId, first_name: 'Other', last_name: 'Staff', status: 'active', deleted_at: null });
    store.tables.it_assets.push(
      { id: personalId, name: 'My assigned laptop', asset_tag: 'OWN-1', employee_id: employeeId, branch_id: branchId, status: 'active', deleted_at: null, price: 999, use_for: 'Office work', description: 'Charger included', warranty_to: new Date('2027-10-01T00:00:00Z'), attachments: [{ url: 'internal-invoice' }], deleted_by: null },
      { id: randomUUID(), name: 'Another employee laptop', employee_id: otherEmployeeId, branch_id: branchId, status: 'active', deleted_at: null },
      { id: inventoryId, name: 'Unassigned inventory', employee_id: null, branch_id: branchId, status: 'inventory', deleted_at: null },
      { id: randomUUID(), name: 'Deleted personal laptop', employee_id: employeeId, branch_id: branchId, status: 'active', deleted_at: new Date() },
      { id: randomUUID(), name: 'Other branch laptop', employee_id: otherEmployeeId, branch_id: randomUUID(), status: 'active', deleted_at: null },
    );
  });
  const call = (method, path, body = {}) => request(app)[method](`${prefix}${path}`).auth(staffToken, { type: 'bearer' }).send(body);

  test('personal reader returns only currently assigned, non-deleted assets without management fields', async () => {
    const response = await call('get', '/it/assets/mine').expect(200);
    expect(response.body.data.map(row => row.id)).toEqual([personalId]);
    expect(response.body.data[0]).toMatchObject({ use_for: 'Office work', description: 'Charger included', warranty_to: '2027-10-01T00:00:00.000Z' });
    expect(response.body.data[0]).not.toHaveProperty('price');
    expect(response.body.data[0]).not.toHaveProperty('attachments');
    expect(response.body.data[0]).not.toHaveProperty('employee_id');
    store.tables.it_assets.find(row => row.id === personalId).employee_id = null;
    const afterReturn = await call('get', '/it/assets/mine').expect(200);
    expect(afterReturn.body.data).toEqual([]);
  });

  test('personal return history survives reassignment, respects corrections and excludes other employees', async () => {
    const sourceId = randomUUID();
    const event = (id, owner) => ({ id, module: 'it', entity_type: 'it_asset', entity_id: personalId, action: 'Returned', actor_name: 'Equipment Admin', created_at: new Date('2026-11-20T03:00:00Z'), metadata: { employee_id: owner, asset_name: 'Returned laptop', asset_tag: 'OWN-1', assigned_at: '2026-11-19', effective_date: '2026-11-20', remark: 'Received' } });
    store.tables.audit_logs.push(event(sourceId, employeeId), event(randomUUID(), otherEmployeeId));
    Object.assign(store.tables.it_assets.find(row => row.id === personalId), { employee_id: otherEmployeeId, name: 'Renamed asset', deleted_at: new Date() });
    const response = await call('get', '/it/assets/mine/returns').expect(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({ id: sourceId, name: 'Returned laptop', status: 'returned', return_record: { returned_at: '2026-11-20', assigned_at: '2026-11-19', remark: 'Received', returned_by: 'Equipment Admin' } });
    expect(response.body.data[0]).not.toHaveProperty('metadata');
    const revision = randomUUID();
    store.tables.audit_logs.push({ id: revision, module: 'it', entity_type: 'it_asset_record', entity_id: sourceId, action: 'Record Updated', metadata: { previous_revision: sourceId, effective_date: '2026-11-21', remark: 'Corrected receipt' } });
    expect((await call('get', '/it/assets/mine/returns').expect(200)).body.data[0].return_record).toMatchObject({ returned_at: '2026-11-21', remark: 'Corrected receipt' });
    store.tables.audit_logs.push({ id: randomUUID(), module: 'it', entity_type: 'it_asset_record', entity_id: sourceId, action: 'Record Deleted', metadata: { previous_revision: revision } });
    expect((await call('get', '/it/assets/mine/returns').expect(200)).body.data).toEqual([]);
  });

  test('personal return history rejects filters and returns nothing without a linked employee', async () => {
    await call('get', `/it/assets/mine/returns?employeeId=${otherEmployeeId}`).expect(400);
    await call('get', `/it/assets/mine/returns?branchId=${branchId}`).expect(400);
    store.tables.employees = store.tables.employees.filter(row => row.id !== employeeId);
    expect((await call('get', '/it/assets/mine/returns').expect(200)).body.data).toEqual([]);
  });

  test('client-supplied employee or branch filters cannot broaden the personal view', async () => {
    await call('get', `/it/assets/mine?employeeId=${otherEmployeeId}`).expect(400);
    await call('get', `/it/assets/mine?branchId=${branchId}`).expect(400);
  });

  test('employees cannot access the management detail endpoint', async () => {
    await call('get', `/it/assets/${personalId}/details`).expect(403);
  });

  test('personal details include the current handover and employee profile without exposing management fields', async () => {
    Object.assign(store.tables.employees.find(row => row.id === employeeId), { first_name: 'Sok', last_name: 'Dara', department: 'Operations', employee_code: 'EMP-01' });
    // The persistence double requires relation fixtures to be supplied explicitly.
    store.tables.it_assets.find(row => row.id === personalId).employees = { first_name: 'Sok', last_name: 'Dara', department: 'Operations', employee_code: 'EMP-01' };
    const assignmentId = randomUUID();
    const sourceId = randomUUID();
    store.tables.audit_logs.push({ id: sourceId, module: 'it', entity_type: 'it_asset', entity_id: personalId, action: 'Assigned', actor_name: 'HR Admin', created_at: new Date('2026-11-19T03:00:00Z'), metadata: { assignment_id: assignmentId, employee_id: employeeId, assigned_at: '2026-11-19T03:00:00Z', assign_for: 'Full Day', to_date_never: true, remark: 'Laptop and charger received' } });
    const response = await call('get', '/it/assets/mine').expect(200);
    expect(response.body.data[0].assignment).toMatchObject({ assigned_by: 'HR Admin', assigned_at: '2026-11-19', assign_for: 'Full Day', to_date_never: true, remark: 'Laptop and charger received' });
    expect(response.body.data[0].employees).toMatchObject({ first_name: 'Sok', department: 'Operations' });
    expect(response.body.data[0]).not.toHaveProperty('attachments');
    store.tables.audit_logs.push({ id: randomUUID(), module: 'it', entity_type: 'it_asset_record', entity_id: sourceId, action: 'Record Updated', metadata: { previous_revision: sourceId, remark: 'Corrected handover note', effective_date: '2026-11-18' } });
    const revised = await call('get', '/it/assets/mine').expect(200);
    expect(revised.body.data[0].assignment).toMatchObject({ assigned_at: '2026-11-18', remark: 'Corrected handover note' });
    store.tables.audit_logs.push({ id: randomUUID(), module: 'it', entity_type: 'it_asset', entity_id: personalId, action: 'Returned', metadata: { assignment_id: assignmentId } });
    expect((await call('get', '/it/assets/mine').expect(200)).body.data[0].assignment).toBeNull();
  });

  test('an authenticated account without a linked employee receives no asset data', async () => {
    store.tables.employees = store.tables.employees.filter(row => row.id !== employeeId);
    const response = await call('get', '/it/assets/mine').expect(200);
    expect(response.body.data).toEqual([]);
  });

  test.each([
    ['post', '/it/assets', () => ({ name: 'Disallowed', branch_id: branchId })],
    ['put', `/it/assets/${personalId}`, () => ({ name: 'Disallowed' })],
    ['delete', `/it/assets/${personalId}`, () => ({})],
    ['post', '/it/assets/assign-by-tags', () => ({ employee_id: employeeId, asset_tags: ['OWN-1'] })],
    ['post', '/it/assets/assign', () => ({ asset_id: personalId, employee_id: employeeId })],
    ['put', `/it/assets/records/${personalId}`, () => ({ expected_revision: personalId, date: '2026-01-01', remark: '' })],
    ['delete', `/it/assets/records/${personalId}`, () => ({ expected_revision: personalId })],
    ['post', `/it/assets/${personalId}/return`, () => ({ expected_employee_id: employeeId })],
    ['put', '/it/assets/categories', () => ({ branch_id: branchId, version: null, categories: [] })],
    ['get', `/it/assets/categories?branchId=${branchId}`, () => ({})],
    ['put', '/it/assets/conditions', () => ({ branch_id: branchId, version: null, conditions: [] })],
    ['get', `/it/assets/conditions?branchId=${branchId}`, () => ({})],
    ['put', '/it/assets/category-types', () => ({ branch_id: branchId, version: null, types: [] })],
    ['get', `/it/assets/category-types?branchId=${branchId}`, () => ({})],
    ['get', `/it/management-data?branchId=${branchId}`, () => ({})],
  ])('employee cannot %s %s even with a legacy IT module grant', async (method, path, body) => {
    store.tables.user_role_assignments[0].app_roles.allowed_modules = ['self-service', 'it-management'];
    await call(method, path, body()).expect(403);
    expect(store.tables.it_assets.find(row => row.id === personalId)).toMatchObject({ employee_id: employeeId, name: 'My assigned laptop', deleted_at: null });
    expect(store.tables.audit_logs).toHaveLength(0);
  });

  test('configured employee category is respected for custom role names', async () => {
    Object.assign(store.tables.user_role_assignments[0].app_roles, { name: 'Custom Asset Viewer', allowed_modules: ['it-management'] });
    await call('put', `/it/assets/${personalId}`, { name: 'Disallowed' }).expect(403);
    await call('get', '/it/assets/mine').expect(200);
  });

  test('legacy staff role without category is also view only', async () => {
    Object.assign(store.tables.user_role_assignments[0].app_roles, { name: 'Staff', category: null, allowed_modules: ['it-management'] });
    await call('put', `/it/assets/${personalId}`, { name: 'Disallowed' }).expect(403);
  });

  test('employee-profile asset readers cannot bypass personal scope with a legacy employee-module grant', async () => {
    store.tables.user_role_assignments[0].app_roles.allowed_modules = ['employees', 'it-management'];
    await call('get', `/employees/${otherEmployeeId}/assets`).expect(403);
    await call('get', '/employees/assets/catalog').expect(403);
    const own = await call('get', `/employees/${employeeId}/assets`).expect(200);
    expect(own.body.data.map(row => row.id)).toEqual([personalId]);
  });

  test('authorized asset managers retain their existing write access', async () => {
    Object.assign(store.tables.user_role_assignments[0].app_roles, { name: 'IT Manager', category: 'admin', allowed_modules: ['it-management'] });
    await call('put', `/it/assets/${personalId}`, { name: 'Managed laptop' }).expect(200);
  });
});

describe.each(['/api', '/api/v1'])('%s asset regression coverage', prefix => {
  const call = (method, path, body) => request(app)[method](`${prefix}${path}`).auth(staffToken, { type: 'bearer' }).send(body);
  const asset = (overrides = {}) => {
    const row = { id: randomUUID(), name: 'Laptop', asset_tag: randomUUID(), branch_id: branchId, employee_id: null, status: 'inventory', deleted_at: null, category: 'Laptop', ...overrides };
    store.tables.it_assets.push(row);
    return row;
  };
  const category = (id, name) => ({ id, name, subType: 'Hardware', trackingBadges: [], keywords: [] });

  test('branch reports exclude unscoped assets, employee snapshots, tickets, and history; global admins retain access', async () => {
    const own = asset();
    const unscoped = asset({ branch_id: null, employee_id: randomUUID(), status: 'active', employees: { first_name: 'Private' } });
    const foreign = asset({ branch_id: randomUUID() });
    store.tables.it_tickets.push({ id: randomUUID(), branch_id: null, deleted_at: null });
    store.tables.audit_logs.push({ id: randomUUID(), module: 'it', entity_type: 'it_asset', entity_id: unscoped.id, action: 'Returned', branch_id: null, metadata: { employee_name: 'Private employee' } });
    const report = await call('get', `/it/management-data?branchId=${branchId}`).expect(200);
    expect(report.body.data.assets.map(row => row.id)).toEqual([own.id]);
    expect(report.body.data.tickets).toEqual([]);
    expect(report.body.data.history).toEqual([]);
    Object.assign(store.tables.user_role_assignments[0].app_roles, { is_admin: true, branch_id: null });
    const global = await call('get', `/it/management-data?branchId=${branchId}`).expect(200);
    expect(global.body.data.assets.map(row => row.id).sort()).toEqual([own.id, unscoped.id].sort());
    expect(global.body.data.assets.some(row => row.id === foreign.id)).toBe(false);
    expect(global.body.data.history).toHaveLength(1);
  });

  test('catalog and tag assignment do not bypass branch access for unscoped assets', async () => {
    store.tables.user_role_assignments[0].app_roles.allowed_modules.push('employees');
    const shared = asset({ branch_id: null });
    const own = asset();
    const catalog = await call('get', `/employees/assets/catalog?branchId=${branchId}`).expect(200);
    expect(catalog.body.data.map(row => row.id)).toEqual([own.id]);
    await call('post', '/it/assets/assign-by-tags', { employee_id: employeeId, asset_tags: [shared.asset_tag] }).expect(409);
    expect(store.tables.it_assets.find(row => row.id === shared.id).employee_id).toBeNull();
  });

  test('deleting a completed return never hides the new assignment to the same employee', async () => {
    const current = asset();
    await call('post', '/it/assets/assign', { asset_id: current.id, employee_id: employeeId, date: '2026-01-01', remark: 'First handover' }).expect(200);
    await call('post', `/it/assets/${current.id}/return`, { expected_employee_id: employeeId, date: '2026-01-02' }).expect(200);
    const returned = store.tables.audit_logs.find(row => row.action === 'Returned');
    await call('post', '/it/assets/assign', { asset_id: current.id, employee_id: employeeId, date: '2026-02-01', remark: 'Second handover' }).expect(200);
    await call('delete', `/it/assets/records/${returned.id}`, { expected_revision: returned.id }).expect(200);
    const mine = await call('get', '/it/assets/mine').expect(200);
    expect(mine.body.data[0].assignment).toMatchObject({ assigned_at: '2026-02-01', remark: 'Second handover' });
    await call('post', `/it/assets/${current.id}/return`, { expected_employee_id: employeeId, date: '2026-02-02' }).expect(200);
    expect((await call('get', '/it/assets/mine').expect(200)).body.data).toEqual([]);
  });

  test('employee asset reader uses corrected handover dates and remarks, and removes returned inventory', async () => {
    store.tables.user_role_assignments[0].app_roles.allowed_modules.push('employees');
    const current = asset({ created_at: new Date('2020-01-01'), description: 'Inventory description' });
    await call('post', '/it/assets/assign', { asset_id: current.id, employee_id: employeeId, date: '2026-02-01', remark: 'Handover remark' }).expect(200);
    const assigned = store.tables.audit_logs.find(row => row.action === 'Assigned');
    await call('put', `/it/assets/records/${assigned.id}`, { expected_revision: assigned.id, date: '2026-02-03', remark: 'Corrected remark' }).expect(200);
    const rows = (await call('get', `/employees/${employeeId}/assets`).expect(200)).body.data;
    expect(rows[0]).toMatchObject({ assigned_date: '2026-02-03', remark: 'Corrected remark' });
    expect(rows[0]).not.toHaveProperty('price');
    await call('post', `/it/assets/${current.id}/return`, { expected_employee_id: employeeId, date: '2026-02-04' }).expect(200);
    expect((await call('get', `/employees/${employeeId}/assets`).expect(200)).body.data).toEqual([]);
  });

  test('category renames and name swaps update current and recycled inventory across business units without changing history', async () => {
    const first = asset({ category: 'Laptop' });
    const second = asset({ category: 'Phone', deleted_at: new Date() });
    const foreign = asset({ category: 'Laptop', branch_id: randomUUID() });
    store.tables.audit_logs.push({ id: randomUUID(), metadata: { asset_category: 'Laptop' } });
    const saved = await call('put', '/it/assets/categories', { branch_id: branchId, version: null, categories: [category('a', 'Laptop'), category('b', 'Phone')] }).expect(200);
    await call('put', '/it/assets/categories', { branch_id: branchId, version: saved.body.data.version, categories: [category('a', 'Phone'), category('b', 'Laptop')] }).expect(200);
    expect(store.tables.it_assets.find(row => row.id === first.id).category).toBe('Phone');
    expect(store.tables.it_assets.find(row => row.id === second.id).category).toBe('Laptop');
    expect(store.tables.it_assets.find(row => row.id === foreign.id).category).toBe('Phone');
    expect(store.tables.audit_logs[0].metadata.asset_category).toBe('Laptop');
  });

  test('legacy prefix and type-only assets migrate with category names and block populated deletion', async () => {
    const prefix = asset({ category: 'Laptop' });
    const legacy = asset({ category: null, type: 'Laptop' });
    const saved = await call('put', '/it/assets/categories', { branch_id: branchId, version: null, categories: [category('laptop_bundle', 'Laptop: Mouse, Charger')] }).expect(200);
    await call('put', '/it/assets/categories', { branch_id: branchId, version: saved.body.data.version, categories: [] }).expect(409);
    await call('put', '/it/assets/categories', { branch_id: branchId, version: saved.body.data.version, categories: [category('laptop_bundle', 'Notebooks')] }).expect(200);
    for (const item of [prefix, legacy]) expect(store.tables.it_assets.find(row => row.id === item.id).category).toBe('Notebooks');
  });

  test('in-use category deletion is rejected and a failed rename rolls back inventory', async () => {
    const current = asset();
    const saved = await call('put', '/it/assets/categories', { branch_id: branchId, version: null, categories: [category('a', 'Laptop')] }).expect(200);
    await call('put', '/it/assets/categories', { branch_id: branchId, version: saved.body.data.version, categories: [] }).expect(409);
    store.prisma.system_settings.updateMany.mockResolvedValueOnce({ count: 0 });
    await call('put', '/it/assets/categories', { branch_id: branchId, version: saved.body.data.version, categories: [category('a', 'Notebook')] }).expect(409);
    expect(store.tables.it_assets.find(row => row.id === current.id).category).toBe('Laptop');
  });

  test('import creates a complete unassigned batch with audit records and generated tags', async () => {
    const response = await call('post', '/it/assets/import', { branch_id: branchId, assets: [
      { name: 'Imported laptop', asset_tag: 'IMP-1', purchase_date: '2026-01-02', price: 42.50 },
      { name: 'Imported phone', status: 'maintenance' },
    ] }).expect(201);
    expect(response.body.data.count).toBe(2);
    expect(store.tables.it_assets).toHaveLength(2);
    expect(store.tables.it_assets.every(row => row.employee_id === null && row.branch_id === branchId)).toBe(true);
    expect(store.tables.it_assets[0].purchase_date).toEqual(new Date('2026-01-02T00:00:00Z'));
    expect(store.tables.it_assets[1].asset_tag).toMatch(/^AST-/);
    expect(store.tables.audit_logs.map(row => row.action)).toEqual(['Created', 'Created']);
  });

  test('import rejects existing and duplicate tags, invalid dates, assigned assets, and foreign branches without partial writes', async () => {
    asset({ asset_tag: 'EXISTS' });
    for (const assets of [
      [{ name: 'Valid' }, { name: 'Duplicate', asset_tag: ' exists ' }],
      [{ name: 'Duplicate', asset_tag: 'A' }, { name: 'Duplicate', asset_tag: 'a' }],
      [{ name: 'Invalid', purchase_date: '2026-02-30' }],
      [{ name: 'Assigned', employee_id: employeeId }],
      [{ name: 'Active', status: 'active' }],
      [{ name: 'Price', price: -1 }],
      Array.from({ length: 101 }, () => ({ name: 'Too many' })),
    ]) {
      const response = await call('post', '/it/assets/import', { branch_id: branchId, assets });
      expect([400, 409]).toContain(response.status);
      expect(store.tables.it_assets).toHaveLength(1);
      expect(store.tables.audit_logs).toHaveLength(0);
    }
    await call('post', '/it/assets/import', { branch_id: randomUUID(), assets: [{ name: 'Foreign' }] }).expect(403);
  });

  test('audit failure on the second import row rolls back the entire batch', async () => {
    const create = store.prisma.audit_logs.create.getMockImplementation();
    store.prisma.audit_logs.create.mockImplementationOnce(create).mockRejectedValueOnce(new Error('Second audit failed'));
    await call('post', '/it/assets/import', { branch_id: branchId, assets: [{ name: 'First' }, { name: 'Second' }] }).expect(500);
    expect(store.tables.it_assets).toHaveLength(0);
    expect(store.tables.audit_logs).toHaveLength(0);
  });

  test('import requires authentication and employees cannot import even with a legacy IT grant', async () => {
    await request(app).post(`${prefix}/it/assets/import`).send({}).expect(401);
    Object.assign(store.tables.user_role_assignments[0].app_roles, { name: 'Employee', category: 'employee' });
    await call('post', '/it/assets/import', { branch_id: branchId, assets: [{ name: 'Forbidden' }] }).expect(403);
  });
});

describe.each(['/api', '/api/v1'])('%s inventory form lifecycle fields', prefix => {
  const call = (method, path, body) => request(app)[method](`${prefix}/it/assets${path}`).auth(staffToken, { type: 'bearer' }).send(body);
  const fields = {
    name: 'Dell Inspiron', branch_id: branchId, type: 'Equipment', category: 'Laptop',
    serial_number: '25E2B0656DF2', asset_tag: 'NYU-987-012', use_for: 'Administration Work',
    lifecycle_years: 10, vendor_supplier: 'cc computer', price: 500, price_currency: 'USD',
    warranty_years: 1, warranty_from: '2026-10-01', warranty_to: '2027-10-01',
    condition: 'New', site: 'UNI Building', description: 'Laptop + Charger + Mouse + Pad + Bag',
  };
  test('create, detail, edit and reload retain every reference form field without inferring type from category', async () => {
    const created = await call('post', '', fields).expect(201);
    const id = created.body.data.id;
    expect(created.body.data).toMatchObject({ ...fields, warranty_from: '2026-10-01T00:00:00.000Z', warranty_to: '2027-10-01T00:00:00.000Z' });
    const details = await call('get', `/${id}/details`).expect(200);
    expect(details.body.data).toMatchObject({ use_for: fields.use_for, lifecycle_years: 10, vendor_supplier: 'cc computer', type: 'Equipment' });
    await call('put', `/${id}`, { warranty_years: 2, warranty_to: '2028-10-01', use_for: 'Field Work', lifecycle_years: 12 }).expect(200);
    const reloaded = await call('get', `/${id}/details`).expect(200);
    expect(reloaded.body.data).toMatchObject({ warranty_years: 2, warranty_to: '2028-10-01T00:00:00.000Z', use_for: 'Field Work', lifecycle_years: 12 });
    await call('put', `/${id}`, { warranty_years: null, warranty_from: null, warranty_to: null, vendor_supplier: null }).expect(200);
    expect((await call('get', `/${id}/details`).expect(200)).body.data).toMatchObject({ warranty_years: null, warranty_from: null, warranty_to: null, vendor_supplier: null });
  });
  test('invalid year values and date ranges reject the entire write, including partial edits', async () => {
    for (const invalid of [{ lifecycle_years: -1 }, { lifecycle_years: 1.5 }, { warranty_years: 101 }, { warranty_from: '2026-02-30' }, { warranty_to: '2025-01-01' }]) {
      await call('post', '', { ...fields, ...invalid }).expect(400);
      expect(store.tables.it_assets).toHaveLength(0);
    }
    const created = await call('post', '', fields).expect(201);
    await call('put', `/${created.body.data.id}`, { warranty_from: '2028-01-01' }).expect(400);
    expect(store.tables.it_assets[0].warranty_from).toEqual(new Date('2026-10-01T00:00:00Z'));
  });
});

describe.each(['/api', '/api/v1'])('%s category feature policies', prefix => {
  const call = (method, path, body) => request(app)[method](`${prefix}/it/assets${path}`).auth(staffToken, { type: 'bearer' }).send(body);
  const config = (flags = {}) => {
    const category = { id: 'equipment', name: 'Equipment', subType: 'Hardware', trackingBadges: [], keywords: [], manageQuantity: false, allowRequest: false, trackSerialNumber: false, trackWarranty: false, trackTagging: false, ...flags };
    store.tables.system_settings.push({ key: `it_asset_categories:${branchId}`, type: 'json', value: JSON.stringify({ version: randomUUID(), categories: [category] }) });
    return category;
  };
  const create = (data = {}) => call('post', '', { name: 'Office unit', branch_id: branchId, category: 'Equipment', ...data });
  test('tracking-disabled categories reject serial and tag inputs, keep warranty optional and never generate a tag', async () => {
    config();
    for (const values of [{ serial_number: 'S1' }, { asset_tag: 'TAG' }]) await create(values).expect(400);
    const saved = await create().expect(201);
    expect(saved.body.data.asset_tag).toBeNull();
    await call('put', `/${saved.body.data.id}`, { serial_number: 'S2' }).expect(400);
    await call('put', `/${saved.body.data.id}`, { asset_tag: 'NEW-TAG' }).expect(400);
    // Warranty is optional (never rejected) when the category does not track it.
    await call('put', `/${saved.body.data.id}`, { warranty_years: 1, warranty_from: '2026-01-01', warranty_to: '2026-12-31' }).expect(200);
    await call('put', `/${saved.body.data.id}`, { name: 'Renamed' }).expect(200);
  });
  test('enabled tracking requires serial and warranty values, generates tags and checks imports too', async () => {
    config({ trackSerialNumber: true, trackWarranty: true, trackTagging: true, tag: 'AST' });
    await create().expect(400);
    await create({ serial_number: 'S1' }).expect(400);
    const saved = await create({ serial_number: 'S1', warranty_years: 1, warranty_from: '2026-01-01', warranty_to: '2027-01-01' }).expect(201);
    expect(saved.body.data.asset_tag).toMatch(/^AST-/);
    await call('put', `/${saved.body.data.id}`, { serial_number: null }).expect(400);
    await call('put', `/${saved.body.data.id}`, { warranty_to: null }).expect(400);
    await call('post', '/import', { branch_id: branchId, assets: [{ name: 'Invalid', category: 'Equipment' }] }).expect(400);
    expect(store.tables.it_assets).toHaveLength(1);
  });
  test('quantity creates individual assignable units with unique tags and rejects disabled or serialized bulk quantities', async () => {
    config({ manageQuantity: true, trackTagging: true, tag: 'AST' });
    const result = await create({ quantity: 3 }).expect(201);
    expect(result.body.data.created_count).toBe(3);
    expect(store.tables.it_assets).toHaveLength(3);
    expect(new Set(store.tables.it_assets.map(row => row.asset_tag)).size).toBe(3);
    expect(store.tables.audit_logs).toHaveLength(3);
    await create({ quantity: 2, asset_tag: 'REUSED' }).expect(400);
    const setting = store.tables.system_settings[0];
    const value = JSON.parse(setting.value); value.categories[0].manageQuantity = false; setting.value = JSON.stringify(value);
    await create({ quantity: 2 }).expect(400);
    value.categories[0].manageQuantity = true; value.categories[0].trackSerialNumber = true; setting.value = JSON.stringify(value);
    await create({ quantity: 2, serial_number: 'ONE-SERIAL' }).expect(400);
  });
  test('bulk import expands physical units and rolls back if any later row violates category policy', async () => {
    config({ manageQuantity: true });
    await call('post', '/import', { branch_id: branchId, assets: [{ name: 'Good', category: 'Equipment', quantity: 3 }, { name: 'Bad', category: 'Equipment', serial_number: 'DISABLED' }] }).expect(400);
    expect(store.tables.it_assets).toHaveLength(0);
    await call('post', '/import', { branch_id: branchId, assets: [{ name: 'Good', category: 'Equipment', quantity: 3 }] }).expect(201);
    expect(store.tables.it_assets).toHaveLength(3);
  });
  test('explicit false wins over legacy badges; turning tracking off preserves historical values on edit', async () => {
    config({ trackSerialNumber: false, trackingBadges: ['Track Serial Number'] });
    const id = randomUUID();
    store.tables.it_assets.push({ id, name: 'Legacy', branch_id: branchId, category: 'Equipment', serial_number: 'LEGACY-SERIAL', employee_id: null, status: 'inventory', deleted_at: null });
    await call('put', `/${id}`, { name: 'Edited', serial_number: 'LEGACY-SERIAL' }).expect(200);
    expect(store.tables.it_assets[0].serial_number).toBe('LEGACY-SERIAL');
    await call('put', `/${id}`, { serial_number: 'NEW-SERIAL' }).expect(400);
  });




});

describe('asset category policy edge cases', () => {
  const call = (method, path, body) => request(app)[method](`/api/it/assets${path}`).auth(staffToken, { type: 'bearer' }).send(body);
  const base = { subType: 'Hardware', trackingBadges: [], keywords: [] };
  test('type-based legacy category changes cannot bypass required tracking fields', async () => {
    store.tables.system_settings.push({ key: `it_asset_categories:${branchId}`, value: JSON.stringify({ version: randomUUID(), categories: [
      { ...base, id: 'furniture', name: 'Furniture', trackSerialNumber: false },
      { ...base, id: 'laptop_bundle', name: 'Laptop', trackSerialNumber: true, trackWarranty: true },
    ] }) });
    const created = await call('post', '', { name: 'Legacy', branch_id: branchId, type: 'Furniture', category: null }).expect(201);
    await call('put', `/${created.body.data.id}`, { type: 'Laptop' }).expect(400);
    expect(store.tables.it_assets[0].type).toBe('Furniture');
  });
  test('serial and tag values are trimmed and unique across active units in the business unit', async () => {
    store.tables.system_settings.push({ key: `it_asset_categories:${branchId}`, value: JSON.stringify({ version: randomUUID(), categories: [{ ...base, id: 'c', name: 'Laptop', trackSerialNumber: true, trackTagging: true }] }) });
    const input = { name: 'Laptop', branch_id: branchId, category: 'Laptop', serial_number: ' SERIAL-1 ', asset_tag: ' TAG-1 ' };
    const created = await call('post', '', input).expect(201);
    expect(created.body.data).toMatchObject({ serial_number: 'SERIAL-1', asset_tag: 'TAG-1' });
    await call('post', '', { ...input, serial_number: 'serial-1', asset_tag: 'TAG-2' }).expect(400);
    await call('post', '', { ...input, serial_number: 'SERIAL-2', asset_tag: 'tag-1' }).expect(400);
    expect(store.tables.it_assets).toHaveLength(1);
  });

});

describe.each(['/api', '/api/v1'])('%s asset purchase and repair approval flow', prefix => {
  let bu, finance;
  const call = (method, path, body, token = staffToken) => request(app)[method](`${prefix}/it/assets${path}`).auth(token, { type: 'bearer' }).send(body);
  const actor = async (name, category, modules = []) => {
    const id = randomUUID(), email = `${name.toLowerCase()}@approval.invalid`;
    store.tables.users.push({ id, email, deleted_at: null, banned_until: null });
    store.tables.employees.push({ id, email, first_name: name, last_name: 'Approver', branch_id: branchId, status: 'active', deleted_at: null });
    store.tables.user_role_assignments.push({ user_id: id, email, display_name: `${name} Approver`, deleted_at: null, app_roles: { name, category, branch_id: branchId, is_admin: false, allowed_modules: modules } });
    return { id, email, token: (await tokenService.createSession({ id, email })).accessToken };
  };
  const purchase = (overrides = {}) => ({ kind: 'purchase', branch_id: branchId, category_id: 'equipment', quantity: 2, reason: 'New office equipment', estimated_cost: 200, currency: 'USD', required_date: '2026-12-01', attachments: [], ...(overrides.kind === 'repair' ? {} : { asset_name: 'Office laptop', specifications: '16 GB RAM, 512 GB SSD' }), ...overrides });
  const submit = async input => (await call('post', '/requests', input).expect(201)).body.data;
  const decision = async (row, action, token = staffToken, extra = {}, status = 200) => (await call('post', `/requests/${row.id}/decision`, { expected_revision: row.revision, action, remark: `Action ${action}`, ...extra }, token).expect(status)).body.data;
  const approved = async input => {
    const row = await submit(input);
    const first = await decision(row, 'approve', bu.token);
    return decision(first, 'approve', finance.token);
  };
  beforeEach(async () => {
    Object.assign(store.tables.branches.find(item => item.id === branchId), { status: 'active' });
    bu = await actor('BU Manager', 'line_manager', ['employees']);
    finance = await actor('Finance', 'admin', ['finance']);
    store.tables.system_settings.push({ key: `it_asset_categories:${branchId}`, value: JSON.stringify({ version: randomUUID(), categories: [{ id: 'equipment', name: 'Equipment', subType: 'Hardware', trackingBadges: [], keywords: [], manageQuantity: true, allowRequest: true, trackSerialNumber: false, trackWarranty: false, trackTagging: false }] }) });
    store.tables.it_asset_approval_settings.push({ branch_id: branchId, bu_user_id: bu.id, finance_user_id: finance.id, approval_mode: 'AND', revision: randomUUID(), updated_by: employeeId });
  });
  test('authorized accounts can request purchases without an employee profile or optional request fields', async () => {
    const requester = await actor('Asset Manager', 'line_manager', ['it_management']);
    store.tables.user_role_assignments.find(item => item.user_id === requester.id).app_roles.is_admin = true;
    store.tables.employees = store.tables.employees.filter(employee => employee.id !== requester.id);
    const response = await call('post', '/requests', purchase({ required_date: null, requested_for: null, attachments: [] }), requester.token).expect(201);
    expect(response.body.data).toMatchObject({ employee_id: null, created_by: requester.id, created_by_name: requester.email, required_date: null, requested_for: null, attachments: [] });
    expect(store.tables.it_asset_requests[0].employee_id).toBeNull();
  });
  test('purchase details are validated, persisted and remain visible to both approvers', async () => {
    for (const input of [purchase({ asset_name: undefined }), purchase({ specifications: undefined }), purchase({ asset_name: '  ' }), purchase({ specifications: '  ' }), purchase({ vendor_supplier: 'x'.repeat(256) })]) {
      await call('post', '/requests', input).expect(400);
    }
    expect(store.tables.it_asset_requests).toHaveLength(0);
    const row = await submit(purchase({ asset_name: '  Dell Inspiron  ', specifications: '  16 GB RAM + charger  ', requested_for: '  Administration  ', vendor_supplier: '  CC Computer  ' }));
    const expected = { asset_name: 'Dell Inspiron', specifications: '16 GB RAM + charger', requested_for: 'Administration', vendor_supplier: 'CC Computer' };
    expect(row).toMatchObject(expected);
    const assigned = await call('get', '/requests?scope=approvals', undefined, bu.token).expect(200);
    expect(assigned.body.data[0]).toMatchObject(expected);
    const endorsed = await decision(row, 'approve', bu.token);
    expect((await decision(endorsed, 'approve', finance.token))).toMatchObject(expected);
    expect(JSON.parse(store.tables.it_asset_requests[0].value)).toMatchObject(expected);
  });
  test('shared inventory fields persist in purchase requests without creating stock and reject conflicting or executable fields', async () => {
    const details = { name: 'Office laptop', description: '16 GB RAM, 512 GB SSD', category: 'Equipment', type: 'Hardware',
      price: 100, price_currency: 'USD', lifecycle_years: 5, vendor_supplier: 'CC Computer', use_for: null,
      warranty_years: 1, warranty_from: '2026-12-01', warranty_to: '2027-12-01', serial_number: null, asset_tag: null,
      condition: 'New', site: 'Office', purchase_date: '2026-12-01', photo_url: 'https://example.com/quote.png' };
    const input = purchase({ asset_details: details, vendor_supplier: 'CC Computer' });
    for (const asset_details of [{ ...details, price: 99 }, { ...details, price_currency: 'KHR' }, { ...details, name: 'Different item' },
      { ...details, description: 'Different specification' }, { ...details, vendor_supplier: 'Different supplier' }, { ...details, category: 'Other' }, { ...details, type: 'Other' },
      { ...details, warranty_to: '2025-01-01' }, { ...details, branch_id: branchId }, { ...details, employee_id: employeeId },
      { ...details, status: 'active' }, { ...details, photo_url: 'javascript:alert(1)' }]) {
      await call('post', '/requests', { ...input, asset_details }).expect(400);
    }
    const row = await approved(input);
    expect(row.asset_details).toMatchObject(details);
    expect(store.tables.it_assets).toHaveLength(0);
    const listed = await call('get', '/requests?scope=approvals', undefined, finance.token).expect(200);
    expect(listed.body.data[0].asset_details).toMatchObject(details);
    const purchased = await decision(row, 'mark_purchased');
    await decision(purchased, 'receive', staffToken, { assets: [1, 2].map(index => ({ name: `Received ${index}`, type: 'Hardware', price: 100, price_currency: 'USD', lifecycle_years: 5, vendor_supplier: 'CC Computer', description: details.description, condition: 'New', site: 'Office' })) });
    expect(store.tables.it_assets).toHaveLength(2);
    expect(store.tables.it_assets.every(item => item.lifecycle_years === 5 && item.vendor_supplier === 'CC Computer')).toBe(true);
  });
  test('shared request fields accept saved categories whose type is empty', async () => {
    const setting = store.tables.system_settings.find(item => item.key === `it_asset_categories:${branchId}`);
    const config = JSON.parse(setting.value); config.categories[0].subType = ''; setting.value = JSON.stringify(config);
    const input = purchase({ asset_details: { name: 'Office laptop', description: '16 GB RAM, 512 GB SSD', category: 'Equipment', type: null, price: 100, price_currency: 'USD' } });
    expect((await submit(input)).asset_details.type).toBeNull();
  });
  test('repair identity is copied from inventory and cannot be overridden by the requester', async () => {
    const id = randomUUID();
    store.tables.it_assets.push({ id, name: 'Existing laptop', asset_tag: 'LAP-1', serial_number: 'SER-1', condition: 'Damaged', site: 'Office', description: 'Laptop + charger', warranty_to: new Date('2027-10-01T00:00:00Z'), category: 'Equipment', type: 'Equipment', status: 'inventory', branch_id: branchId, employee_id: null, deleted_at: null });
    const input = purchase({ kind: 'repair', asset_id: id, quantity: 1, vendor_supplier: 'Repair shop', repair_work: '  Replace keyboard  ', repair_accessories: '  Charger + bag  ' });
    await call('post', '/requests', { ...input, asset_name: 'Forged name' }).expect(400);
    await call('post', '/requests', { ...input, specifications: 'Forged details' }).expect(400);
    await call('post', '/requests', { ...input, asset_serial_number: 'FORGED' }).expect(400);
    await call('post', '/requests', { ...input, asset_details: { name: 'Forged', price: 0, price_currency: 'USD' } }).expect(400);
    await call('post', '/requests', { ...input, repair_work: 'x'.repeat(2001) }).expect(400);
    await call('post', '/requests', { ...input, repair_accessories: 'x'.repeat(1001) }).expect(400);
    await call('post', '/requests', purchase({ repair_work: 'Repair work' })).expect(400);
    await call('post', '/requests', purchase({ repair_accessories: 'Charger' })).expect(400);
    const row = await submit(input);
    expect(row).toMatchObject({ asset_id: id, asset_name: 'Existing laptop', asset_tag: 'LAP-1', asset_serial_number: 'SER-1', asset_condition: 'Damaged', asset_location: 'Office', asset_holder: null, vendor_supplier: 'Repair shop', repair_work: 'Replace keyboard', repair_accessories: 'Charger + bag', asset_description: 'Laptop + charger', asset_warranty_to: '2027-10-01' });
    expect(row.asset_details).toMatchObject({ name: 'Existing laptop', asset_tag: 'LAP-1', serial_number: 'SER-1', description: 'Laptop + charger', warranty_to: '2027-10-01', condition: 'Damaged', site: 'Office' });
    const endorsed = await decision(row, 'approve', bu.token);
    expect(await decision(endorsed, 'approve', finance.token)).toMatchObject({ repair_work: 'Replace keyboard', repair_accessories: 'Charger + bag', asset_warranty_to: '2027-10-01' });
    const options = await call('get', `/request-options?branchId=${branchId}`).expect(200);
    expect(options.body.data).toHaveProperty('business_unit');
    expect(options.body.data.requester).toBeTruthy();
  });
  test('submission alerts only BU, then BU approval alerts Finance, then Finance approval alerts HR; no inventory is created', async () => {
    const row = await submit(purchase());
    expect(row.status).toBe('pending_bu');
    expect(store.tables.it_assets).toHaveLength(0);
    expect(store.tables.notifications.map(item => item.recipient_user_id)).toEqual([bu.id]);
    await decision(row, 'approve', finance.token, {}, 403);
    await decision(row, 'approve', staffToken, {}, 403);
    const endorsed = await decision(row, 'approve', bu.token);
    expect(endorsed.status).toBe('pending_finance');
    expect(store.tables.notifications.some(item => item.recipient_user_id === finance.id)).toBe(true);
    const final = await decision(endorsed, 'approve', finance.token);
    expect(final.status).toBe('approved');
    expect(final.history.map(item => item.action)).toEqual(['submitted', 'bu_approve', 'finance_approve']);
    expect(store.tables.notifications.filter(item => item.recipient_user_id === employeeId)).toHaveLength(2);
    expect(store.tables.it_assets).toHaveLength(0);
    await decision(endorsed, 'approve', finance.token, {}, 409);
  });
  test('purchase is marked purchased, then receipt atomically creates the approved number of unassigned inventory units', async () => {
    let row = await approved(purchase());
    await decision(row, 'receive', staffToken, { assets: [] }, 400);
    row = await decision(row, 'mark_purchased');
    const assets = [1, 2].map(index => ({ name: `Received unit ${index}`, price: 100, price_currency: 'USD', condition: 'New', site: 'Office' }));
    const received = await decision(row, 'receive', staffToken, { assets });
    expect(received.status).toBe('received');
    expect(received.actual_cost).toBe(200);
    expect(received.inventory_ids).toHaveLength(2);
    expect(store.tables.it_assets.every(item => item.branch_id === branchId && item.employee_id === null && item.status === 'inventory')).toBe(true);
    expect(store.tables.audit_logs.filter(item => item.action === 'Created')).toHaveLength(2);
    await decision(row, 'receive', staffToken, { assets }, 409);
  });
  test('receipt rejects over-budget, mismatched currency, missing units and unauthorized approver execution', async () => {
    let row = await approved(purchase()); row = await decision(row, 'mark_purchased');
    const asset = { name: 'Received', price: 100, price_currency: 'USD', condition: 'New', site: 'Office' };
    await decision(row, 'receive', finance.token, { assets: [asset, asset] }, 403);
    await decision(row, 'receive', staffToken, { assets: [asset] }, 400);
    await decision(row, 'receive', staffToken, { assets: [asset, { ...asset, price: 101 }] }, 400);
    await decision(row, 'receive', staffToken, { assets: [asset, { ...asset, price_currency: 'KHR' }] }, 400);
    expect(store.tables.it_assets).toHaveLength(0);
    expect(JSON.parse(store.tables.it_asset_requests[0].value).status).toBe('purchased');
  });
  test('renamed categories retain their approval identity at receipt, and notification failure rolls back submission', async () => {
    const notify = store.prisma.notifications.create;
    notify.mockRejectedValueOnce(new Error('Notification storage failed'));
    await call('post', '/requests', purchase()).expect(500);
    expect(store.tables.it_asset_requests).toHaveLength(0);
    let row = await approved(purchase()); row = await decision(row, 'mark_purchased');
    const categorySetting = store.tables.system_settings.find(item => item.key === `it_asset_categories:${branchId}`);
    const config = JSON.parse(categorySetting.value); config.categories[0].name = 'Renamed Equipment'; categorySetting.value = JSON.stringify(config);
    const assets = [1, 2].map(index => ({ name: `Renamed unit ${index}`, price: 90, price_currency: 'USD', condition: 'New', site: 'Office' }));
    await decision(row, 'receive', staffToken, { assets });
    expect(store.tables.it_assets.every(item => item.category === 'Renamed Equipment')).toBe(true);
    expect(JSON.parse(store.tables.it_asset_requests[0].value).category_name).toBe('Equipment');
  });
  test('request money values reject sub-cent precision and empty approval reasons', async () => {
    await call('post', '/requests', purchase({ estimated_cost: 200.001 })).expect(400);
    const row = await submit(purchase());
    await call('post', `/requests/${row.id}/decision`, { expected_revision: row.revision, action: 'approve', remark: '   ' }, bu.token).expect(400);
    expect(JSON.parse(store.tables.it_asset_requests[0].value).status).toBe('pending_bu');
  });
  test('receipt rollback includes all units, request status, and alerts when audit recording fails', async () => {
    let row = await approved(purchase()); row = await decision(row, 'mark_purchased');
    const before = store.tables.notifications.length;
    store.failAudit();
    await decision(row, 'receive', staffToken, { assets: [1, 2].map(index => ({ name: `Unit ${index}`, price: 80, price_currency: 'USD', condition: 'New', site: 'Office' })) }, 500);
    expect(store.tables.it_assets).toHaveLength(0);
    expect(store.tables.notifications).toHaveLength(before);
    expect(JSON.parse(store.tables.it_asset_requests[0].value).status).toBe('purchased');
  });
  test('repair requires an existing asset, independent approvals, inventory return before starting, and completion cost', async () => {
    const id = randomUUID();
    store.tables.it_assets.push({ id, name: 'Repair laptop', branch_id: branchId, category: 'Equipment', employee_id: employeeId, status: 'active', deleted_at: null });
    let row = await approved(purchase({ kind: 'repair', asset_id: id, quantity: 1 }));
    await decision(row, 'start_repair', staffToken, {}, 409);
    Object.assign(store.tables.it_assets[0], { employee_id: null, status: 'inventory' });
    row = await decision(row, 'start_repair');
    expect(row.status).toBe('in_repair'); expect(store.tables.it_assets[0].status).toBe('maintenance');
    await decision(row, 'complete_repair', staffToken, { actual_cost: 201, condition: 'Good' }, 400);
    const completed = await decision(row, 'complete_repair', staffToken, { actual_cost: 150, condition: 'Good' });
    expect(completed.status).toBe('completed'); expect(completed.actual_cost).toBe(150);
    expect(store.tables.it_assets[0]).toMatchObject({ status: 'inventory', condition: 'Good', employee_id: null });
  });
  test('repair prevents duplicate open requests and branch-crossing asset selection', async () => {
    const id = randomUUID(); store.tables.it_assets.push({ id, name: 'Repair item', branch_id: branchId, category: 'Equipment', employee_id: null, status: 'inventory', deleted_at: null });
    await submit(purchase({ kind: 'repair', asset_id: id, quantity: 1 }));
    await call('post', '/requests', purchase({ kind: 'repair', asset_id: id, quantity: 1 })).expect(409);
    const foreign = randomUUID(); store.tables.it_assets.push({ id: foreign, branch_id: randomUUID(), status: 'inventory', deleted_at: null });
    await call('post', '/requests', purchase({ kind: 'repair', asset_id: foreign, quantity: 1 })).expect(400);
  });
  test('employees cannot submit, list, cancel, approve, access options or configure approvers even with legacy IT permissions', async () => {
    const row = await submit(purchase());
    Object.assign(store.tables.user_role_assignments[0].app_roles, { name: 'Employee', category: 'employee', allowed_modules: ['it-management', 'settings'] });
    await call('get', '/requests').expect(403);
    await call('get', `/requests?scope=management&branchId=${branchId}`).expect(403);
    await call('get', `/request-options?branchId=${branchId}`).expect(403);
    await call('post', '/requests', purchase()).expect(403);
    await decision(row, 'cancel', staffToken, {}, 403);
    await decision(row, 'approve', staffToken, {}, 403);
    await call('get', `/approval-settings?branchId=${branchId}`).expect(403);
  });
  test('assigned approvers can read their requests without IT module access; unrelated and foreign managers cannot', async () => {
    const row = await submit(purchase());
    expect((await call('get', '/requests?scope=approvals', undefined, bu.token).expect(200)).body.data.map(item => item.id)).toEqual([row.id]);
    const unrelated = await actor('Other Manager', 'line_manager', ['employees']);
    expect((await call('get', '/requests?scope=approvals', undefined, unrelated.token).expect(200)).body.data).toEqual([]);
    await decision(row, 'approve', unrelated.token, {}, 403);
    await call('get', `/requests?scope=management&branchId=${branchId}`, undefined, bu.token).expect(403);
    store.tables.user_role_assignments[0].app_roles.branch_id = randomUUID();
    await call('get', `/requests?scope=management&branchId=${branchId}`).expect(403);
  });
  test('missing, self-assigned, same-person or inactive approvers block submission', async () => {
    const config = store.tables.it_asset_approval_settings[0];
    store.tables.it_asset_approval_settings = [];
    await call('post', '/requests', purchase()).expect(400);
    store.tables.it_asset_approval_settings.push(config);
    store.tables.it_asset_approval_settings[0].bu_user_id = employeeId;
    await call('post', '/requests', purchase()).expect(403);
    store.tables.it_asset_approval_settings[0].bu_user_id = finance.id;
    await call('post', '/requests', purchase()).expect(403);
    store.tables.it_asset_approval_settings[0].bu_user_id = bu.id;
    store.tables.users.find(item => item.id === finance.id).banned_until = new Date('2099-01-01');
    await call('post', '/requests', purchase()).expect(400);
    expect(store.tables.it_asset_requests).toHaveLength(0);
  });
  test('rejection and cancellation retain reasons and alert the requester; terminal requests cannot advance', async () => {
    let row = await submit(purchase());
    row = await decision(row, 'reject', bu.token);
    expect(row.status).toBe('rejected'); expect(row.history.at(-1).remark).toBe('Action reject');
    await decision(row, 'approve', finance.token, {}, 403);
    let second = await submit(purchase()); second = await decision(second, 'cancel');
    expect(second.status).toBe('cancelled');
    expect(store.tables.notifications.some(item => item.recipient_user_id === employeeId && item.title.includes('rejected'))).toBe(true);
  });
  test.each(['bu', 'finance'])('OR notifies both approvers and lets %s approve independently exactly once', async role => {
    store.tables.it_asset_approval_settings[0].approval_mode = 'OR';
    const row = await submit(purchase());
    expect(row).toMatchObject({ approval_mode: 'OR', status: 'pending_either' });
    expect(store.tables.notifications.map(item => item.recipient_user_id)).toEqual([bu.id, finance.id]);
    for (const approver of [bu, finance]) {
      const listed = await call('get', '/requests?scope=approvals', undefined, approver.token).expect(200);
      expect(listed.body.data[0].actions).toEqual(['approve', 'reject']);
    }
    await decision(row, 'approve', staffToken, {}, 403);
    const approver = role === 'bu' ? bu : finance, other = role === 'bu' ? finance : bu;
    const result = await decision(row, 'approve', approver.token);
    expect(result.status).toBe('approved'); expect(result.history.at(-1).action).toBe(`${role}_approve`);
    await decision(row, 'approve', other.token, {}, 409);
    await decision(result, 'approve', other.token, {}, 403);
    expect(store.tables.it_assets).toHaveLength(0);
    const listed = await call('get', '/requests?scope=approvals', undefined, other.token).expect(200);
    expect(listed.body.data[0].actions).toEqual([]);
    expect(store.tables.notifications.some(item => item.recipient_user_id === other.id && item.title.includes('approved by other approver'))).toBe(true);
  });
  test('OR lets the remaining approver approve after one rejection and rejects only after both reject', async () => {
    store.tables.it_asset_approval_settings[0].approval_mode = 'OR';
    const first = await submit(purchase());
    const declined = await decision(first, 'reject', finance.token);
    expect(declined.status).toBe('pending_either');
    expect(declined.history.at(-1).action).toBe('finance_reject');
    await decision(declined, 'approve', finance.token, {}, 403);
    expect((await decision(declined, 'approve', bu.token)).status).toBe('approved');
    let second = await submit(purchase()); second = await decision(second, 'reject', bu.token);
    second = await decision(second, 'reject', finance.token);
    expect(second.status).toBe('rejected');
    expect(second.history.map(item => item.action)).toEqual(['submitted', 'bu_reject', 'finance_reject']);
    await decision(second, 'approve', bu.token, {}, 403);
  });
  test('approval mode is snapshotted for both rules and legacy requests retain sequential AND approval', async () => {
    const and = await submit(purchase());
    store.tables.it_asset_approval_settings[0].approval_mode = 'OR';
    await decision(and, 'approve', finance.token, {}, 403);
    expect((await decision(and, 'approve', bu.token)).status).toBe('pending_finance');
    const or = await submit(purchase());
    store.tables.it_asset_approval_settings[0].approval_mode = 'AND';
    expect((await decision(or, 'approve', finance.token)).status).toBe('approved');
    const legacy = await submit(purchase());
    const record = store.tables.it_asset_requests.find(item => item.id === legacy.id), value = JSON.parse(record.value);
    delete value.approval_mode; record.value = JSON.stringify(value);
    await decision(legacy, 'approve', finance.token, {}, 403);
    expect((await decision(legacy, 'approve', bu.token)).status).toBe('pending_finance');
    store.tables.it_asset_approval_settings[0].approval_mode = 'OR';
    const cancelled = await decision(await submit(purchase()), 'cancel'); expect(cancelled.status).toBe('cancelled');
  });
  test('request actions follow the current status and cannot skip steps or enter the wrong workflow', async () => {
    const row = await submit(purchase());
    const stages = [
      ['pending_bu', ['cancel'], { cancel: 'cancelled' }],
      ['pending_finance', ['cancel'], { cancel: 'cancelled' }],
      ['pending_either', ['cancel'], { cancel: 'cancelled' }],
      ['approved', ['cancel', 'mark_purchased'], { cancel: 'cancelled', mark_purchased: 'purchased' }],
      ['purchased', ['receive'], { receive: 'received' }],
      ['received', [], {}], ['rejected', [], {}], ['cancelled', [], {}],
      ['in_repair', [], {}], ['completed', [], {}],
    ];
    for (const kind of ['purchase', 'repair']) {
      const kindStages = stages.map(stage => {
        if (kind === 'repair' && stage[0] === 'approved') return ['approved', ['cancel', 'start_repair'], { cancel: 'cancelled', start_repair: 'in_repair' }];
        if (kind === 'repair' && stage[0] === 'in_repair') return ['in_repair', ['complete_repair'], { complete_repair: 'completed' }];
        if (kind === 'repair' && stage[0] === 'purchased') return ['purchased', [], {}];
        return stage;
      });
      for (const [status, actions, transitions] of kindStages) {
      const current = { ...row, kind, status, approval_mode: status === 'pending_either' ? 'OR' : 'AND' };
      store.tables.it_asset_requests.find(item => item.id === row.id).value = JSON.stringify(current);
      const response = await call('get', `/requests?scope=management&branchId=${branchId}`).expect(200);
      const listed = response.body.data.find(item => item.id === row.id);
      expect(listed.actions).toEqual(actions);
      expect(listed.transitions).toEqual(transitions);
      for (const action of ['mark_purchased', 'receive', 'start_repair', 'complete_repair'].filter(action => !actions.includes(action))) {
        await decision(current, action, staffToken, {}, 403);
      }
      expect(JSON.parse(store.tables.it_asset_requests.find(item => item.id === row.id).value).status).toBe(status);
    }
    }
    expect(store.tables.it_assets).toHaveLength(0);
  });
  test('approval settings update untouched pending requests, notify approvers and remove per-request rule editing', async () => {
    const row = await submit(purchase());
    const input = { branch_id: branchId, expected_revision: store.tables.it_asset_approval_settings[0].revision, bu_user_id: bu.id, finance_user_id: finance.id, approval_mode: 'OR' };
    await call('put', '/approval-settings', input).expect(403);
    store.tables.user_role_assignments[0].app_roles.is_admin = true;
    await call('put', '/approval-settings', input).expect(200);
    const listed = await call('get', `/requests?scope=management&branchId=${branchId}`).expect(200);
    const updated = listed.body.data.find(item => item.id === row.id);
    expect(updated).toMatchObject({ approval_mode: 'OR', status: 'pending_either' });
    expect(updated.revision).not.toBe(row.revision);
    expect(updated.actions).not.toContain('update_approval_rule');
    expect(updated.history.at(-1)).toMatchObject({ action: 'update_approval_rule', actor_id: employeeId });
    expect(updated.history.at(-1).remark).toContain('AND → OR');
    for (const id of [bu.id, finance.id]) expect(store.tables.notifications.some(item => item.recipient_user_id === id && item.title.includes('Approval rule updated'))).toBe(true);
    await decision(row, 'approve', bu.token, {}, 409);
    await decision(updated, 'update_approval_rule', staffToken, { approval_mode: 'AND' }, 400);
    expect((await decision(updated, 'approve', finance.token)).status).toBe('approved');
    await call('put', '/approval-settings', input).expect(409);
  });
  test('settings preserve responded requests and other business units while updating untouched OR requests to AND', async () => {
    const endorsed = await decision(await submit(purchase()), 'approve', bu.token);
    store.tables.it_asset_approval_settings[0].approval_mode = 'OR';
    const declined = await decision(await submit(purchase()), 'reject', bu.token);
    const pending = await submit(purchase());
    const foreign = { ...pending, id: randomUUID(), branch_id: randomUUID() };
    store.tables.it_asset_requests.push({ id: foreign.id, branch_id: foreign.branch_id, value: JSON.stringify(foreign) });
    store.tables.user_role_assignments[0].app_roles.is_admin = true;
    await call('put', '/approval-settings', { branch_id: branchId, expected_revision: store.tables.it_asset_approval_settings[0].revision, bu_user_id: bu.id, finance_user_id: finance.id, approval_mode: 'AND' }).expect(200);
    const stored = id => JSON.parse(store.tables.it_asset_requests.find(item => item.id === id).value);
    expect(stored(endorsed.id)).toMatchObject({ status: 'pending_finance', revision: endorsed.revision });
    expect(stored(declined.id)).toMatchObject({ approval_mode: 'OR', status: 'pending_either', revision: declined.revision });
    expect(stored(foreign.id)).toMatchObject({ approval_mode: 'OR', revision: foreign.revision });
    const updated = stored(pending.id);
    expect(updated).toMatchObject({ approval_mode: 'AND', status: 'pending_bu' });
    await decision(updated, 'approve', finance.token, {}, 403);
    expect((await decision(updated, 'approve', bu.token)).status).toBe('pending_finance');
  });
  test('a concurrent pending request change rolls back approval settings and rule notifications', async () => {
    const row = await submit(purchase());
    const settingsBefore = structuredClone(store.tables.it_asset_approval_settings[0]);
    const notificationsBefore = store.tables.notifications.length;
    store.tables.user_role_assignments[0].app_roles.is_admin = true;
    store.prisma.it_asset_requests.updateMany.mockResolvedValueOnce({ count: 0 });
    await call('put', '/approval-settings', { branch_id: branchId, expected_revision: settingsBefore.revision, bu_user_id: bu.id, finance_user_id: finance.id, approval_mode: 'OR' }).expect(409);
    expect(store.tables.it_asset_approval_settings[0]).toEqual(settingsBefore);
    expect(JSON.parse(store.tables.it_asset_requests[0].value).revision).toBe(row.revision);
    expect(store.tables.notifications).toHaveLength(notificationsBefore);
  });
  test('scoped admin saves approval mode with revision checks and invalid modes never change settings', async () => {
    store.tables.user_role_assignments[0].app_roles.is_admin = true;
    const input = { branch_id: branchId, expected_revision: store.tables.it_asset_approval_settings[0].revision, bu_user_id: bu.id, finance_user_id: finance.id, approval_mode: 'OR' };
    await call('put', '/approval-settings', { ...input, approval_mode: 'invalid' }).expect(400);
    const saved = await call('put', '/approval-settings', input).expect(200);
    expect(saved.body.data.settings.approval_mode).toBe('OR');
    await call('put', '/approval-settings', { ...input, approval_mode: 'AND' }).expect(409);
    const options = await call('get', `/request-options?branchId=${branchId}`).expect(200);
    expect(options.body.data.approval_mode).toBe('OR');
    const { approval_mode: _mode, ...legacyInput } = input;
    const preserved = await call('put', '/approval-settings', { ...legacyInput, expected_revision: saved.body.data.settings.revision }).expect(200);
    expect(preserved.body.data.settings.approval_mode).toBe('OR');
    const both = await call('put', '/approval-settings', { ...input, approval_mode: 'AND', expected_revision: preserved.body.data.settings.revision }).expect(200);
    expect(both.body.data.settings.approval_mode).toBe('AND');
  });
  test('approver candidates use bulk reads and retain account and latest-role eligibility checks', async () => {
    const { assetApproverCandidates } = await import('../assets/services/asset-approval-settings.js');
    const excluded = [];
    for (const state of ['employee', 'banned', 'deleted', 'missing-role', 'latest-employee']) {
      const id = randomUUID(); excluded.push(id);
      store.tables.users.push({ id, email: `${state}@test.invalid`, deleted_at: state === 'deleted' ? new Date() : null, banned_until: state === 'banned' ? new Date(Date.now() + 60000) : null });
      const assignment = { user_id: id, email: `${state}@test.invalid`, display_name: state, deleted_at: null, updated_at: new Date().toISOString(), app_roles: state === 'missing-role' ? null : { name: state, category: state.includes('employee') ? 'employee' : 'line_manager', is_admin: false } };
      store.tables.user_role_assignments.push(assignment);
      if (state === 'latest-employee') store.tables.user_role_assignments.push({ ...assignment, updated_at: new Date(0).toISOString(), app_roles: { name: 'Manager', category: 'line_manager', is_admin: false } });
    }
    for (let i = 0; i < 30; i++) {
      const id = randomUUID();
      store.tables.users.push({ id, email: `manager-${i}@test.invalid`, deleted_at: null, banned_until: null });
      store.tables.user_role_assignments.push({ user_id: id, email: `manager-${i}@test.invalid`, display_name: `Manager ${i}`, deleted_at: null, app_roles: { name: 'Manager', category: 'line_manager', is_admin: false } });
    }
    store.prisma.users.findUnique.mockClear(); store.prisma.users.findMany.mockClear();
    store.prisma.user_role_assignments.findFirst.mockClear(); store.prisma.user_role_assignments.findMany.mockClear();
    const candidates = await assetApproverCandidates(store.prisma);
    expect(candidates).toHaveLength(32);
    expect(candidates.map(item => item.id)).toEqual(expect.arrayContaining([bu.id, finance.id]));
    expect(candidates.some(item => excluded.includes(item.id))).toBe(false);
    expect(store.prisma.users.findMany).toHaveBeenCalledTimes(1);
    expect(store.prisma.user_role_assignments.findMany).toHaveBeenCalledTimes(1);
    expect(store.prisma.users.findUnique).not.toHaveBeenCalled();
    expect(store.prisma.user_role_assignments.findFirst).not.toHaveBeenCalled();
    store.tables.user_role_assignments[0].app_roles.is_admin = true;
    const response = await call('get', `/approval-settings?branchId=${branchId}`).expect(200);
    expect(response.body.data.candidates).toHaveLength(32);
    expect(response.body.data.canConfigure).toBe(true);
  });
  test('only scoped administrators configure distinct active non-employee approvers with revision checks', async () => {
    const revision = store.tables.it_asset_approval_settings[0].revision;
    const input = { branch_id: branchId, expected_revision: revision, bu_user_id: bu.id, finance_user_id: finance.id };
    await call('put', '/approval-settings', input).expect(403);
    store.tables.user_role_assignments[0].app_roles.is_admin = true;
    const result = await call('put', '/approval-settings', input).expect(200);
    expect(result.body.data.settings.bu_user_id).toBe(bu.id);
    await call('put', '/approval-settings', input).expect(409);
    await call('put', '/approval-settings', { ...input, expected_revision: result.body.data.settings.revision, finance_user_id: bu.id }).expect(400);
    store.tables.user_role_assignments.find(item => item.user_id === finance.id).app_roles.category = 'employee';
    await call('put', '/approval-settings', { ...input, expected_revision: result.body.data.settings.revision }).expect(403);
  });
});
