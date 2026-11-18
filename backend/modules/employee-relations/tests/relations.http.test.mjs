import { beforeEach, describe, test, expect, jest, afterAll } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';

configureEnvironment('postgresql://unused:unused@127.0.0.1:1/relations_http_test');
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
const { employeeRelationsService } = await import('../services/employee-relations.service.js');
const { cacheService } = await import('../../../services/cache.service.js');
const branch = randomUUID(), otherBranch = randomUUID(), staffId = randomUUID(), adminId = randomUUID(), complaintId = randomUUID();
let staff, admin;
afterAll(() => cacheService.clear());
beforeEach(async () => {
  jest.restoreAllMocks(); store.reset(); cacheService.clear();
  for (const [id, role] of [[staffId, 'staff'], [adminId, 'admin']]) {
    const email = `${role}@relations.example.invalid`;
    store.tables.employees.push({ id, email, branch_id: branch, role: 'STAFF', deleted_at: null });
    store.tables.user_role_assignments.push({ user_id: id, email, deleted_at: null, app_roles: { name: role, branch_id: role === 'admin' ? null : branch, is_admin: role === 'admin', allowed_modules: role === 'admin' ? ['*'] : [] } });
    const access = await tokenService.createSession({ id, email });
    if (role === 'admin') admin = access.accessToken; else staff = access.accessToken;
  }
});
describe.each(['/api', '/api/v1'])('%s employee relations', prefix => {
  test('movement delete uses supported columns and excludes deleted rows from the list', async () => {
    const id = randomUUID();
    store.tables.employee_movements.push({
      id, employee_id: staffId, movement_type: 'promote', title: 'Promotion',
      effective_date: new Date('2026-01-01'), created_at: new Date('2026-01-01'), updated_at: new Date('2026-01-01'),
      deleted_at: null, branch_id: branch, previous_values: {}, new_values: {}, application_status: null, employee_delta: null,
    });
    const update = store.prisma.employee_movements.update;
    update.mockClear();
    await request(app).delete(`${prefix}/hr/movements/${id}`).auth(admin, { type: 'bearer' }).expect(200);
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0].data).not.toHaveProperty('deleted_by');
    expect(update.mock.calls[0][0].data.deleted_at).toBeInstanceOf(Date);
    const response = await request(app).get(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).expect(200);
    expect(response.body.data).toEqual([]);
    await request(app).delete(`${prefix}/hr/movements/${id}`).auth(admin, { type: 'bearer' }).expect(404);
    expect(update).toHaveBeenCalledTimes(1);
  });
  test('staff cannot delete a movement without management permission', async () => {
    const id = randomUUID();
    store.tables.employee_movements.push({
      id, employee_id: adminId, movement_type: 'promote', title: 'Promotion',
      effective_date: new Date('2026-01-01'), created_at: new Date('2026-01-01'), updated_at: new Date('2026-01-01'),
      deleted_at: null, branch_id: branch, previous_values: {}, new_values: {}, application_status: null, employee_delta: null,
    });
    const update = store.prisma.employee_movements.update;
    update.mockClear();
    await request(app).delete(`${prefix}/hr/movements/${id}`).auth(staff, { type: 'bearer' }).expect(403);
    expect(update).not.toHaveBeenCalled();
  });
  test('applied Change Status updates current employee details without rewriting the joining date', async () => {
    const target = store.tables.employees.find(row => row.id === staffId);
    Object.assign(target, { department: 'Original', position: 'Assistant', join_date: new Date('2020-02-03') });
    const created = await request(app).post(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).send({
      employee_id: staffId, movement_type: 'transfer', title: 'Department Transfer', effective_date: '2026-01-01',
      previous_values: { department: 'Original', position: 'Assistant' },
      new_values: { department: 'Operations', position: 'Director' },
      employee_changes: { department: 'Operations', position: 'Director' },
    }).expect(201);
    expect(created.body.data.application_status).toBe('applied');
    expect(store.tables.employee_movements).toHaveLength(1);
    expect(target.department).toBe('Operations');
    expect(target.position).toBe('Director');
    expect(target.join_date).toEqual(new Date('2020-02-03'));

    const detail = await request(app).get(`${prefix}/employees/${staffId}`).auth(admin, { type: 'bearer' }).expect(200);
    expect(detail.body.data).toMatchObject({ department: 'Operations', position: 'Director', join_date: '2020-02-03' });
  });
  test('failed movement persistence rolls back the employee update', async () => {
    const target = store.tables.employees.find(row => row.id === staffId);
    Object.assign(target, { department: 'Original', position: 'Assistant', join_date: new Date('2020-02-03') });
    store.failAudit();
    await request(app).post(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).send({
      employee_id: staffId, movement_type: 'transfer', title: 'Department Transfer', effective_date: '2026-01-01',
      previous_values: { department: 'Original' }, new_values: { department: 'Should rollback' },
      employee_changes: { department: 'Should rollback' },
    }).expect(500);
    const restored = store.tables.employees.find(row => row.id === staffId);
    expect(restored.department).toBe('Original');
    expect(restored.position).toBe('Assistant');
    expect(store.tables.employee_movements).toHaveLength(0);
  });
  test.each(['/complaints','/movements/change-status-types','/movements/legacy','/meeting-rooms/rooms'])('%s requires authentication', async path => {
    await request(app).get(`${prefix}/hr${path}`).expect(401);
  });
  test('staff complaints are scoped to the caller', async () => {
    const list = jest.spyOn(employeeRelationsService, 'listComplaints').mockResolvedValue([]);
    const response = await request(app).get(`${prefix}/hr/complaints`).auth(staff, { type: 'bearer' }).expect(200);
    expect(response.body.data).toEqual([]);
    expect(list).toHaveBeenCalledWith({ employee_id: staffId });
  });
  test('admin can list complaints without branch scope', async () => {
    const list = jest.spyOn(employeeRelationsService, 'listComplaints').mockResolvedValue([]);
    await request(app).get(`${prefix}/hr/complaints`).auth(admin, { type: 'bearer' }).expect(200);
    expect(list).toHaveBeenCalledWith({});
  });
  test('staff cannot update or delete another branch complaint', async () => {
    jest.spyOn(employeeRelationsService, 'getComplaint').mockResolvedValue({ id: complaintId, employee_id: adminId, branch_id: otherBranch });
    const update = jest.spyOn(employeeRelationsService, 'updateComplaint');
    const remove = jest.spyOn(employeeRelationsService, 'deleteComplaint');
    await request(app).put(`${prefix}/hr/complaints/${complaintId}`).auth(staff, { type: 'bearer' }).send({ status: 'pending' }).expect(403);
    await request(app).delete(`${prefix}/hr/complaints/${complaintId}`).auth(staff, { type: 'bearer' }).expect(403);
    expect(update).not.toHaveBeenCalled(); expect(remove).not.toHaveBeenCalled();
  });
  test('movement settings require access and validate data', async () => {
    await request(app).get(`${prefix}/hr/movements/change-status-types`).auth(staff, { type: 'bearer' }).expect(403);
    await request(app).put(`${prefix}/hr/movements/change-status-types`).auth(staff, { type: 'bearer' }).send({ items: [] }).expect(403);
    await request(app).put(`${prefix}/hr/movements/change-status-types`).auth(admin, { type: 'bearer' }).send({ items: 'invalid' }).expect(400);
    jest.spyOn(employeeRelationsService, 'getMovementChangeStatusTypes').mockResolvedValue('[]');
    const response = await request(app).get(`${prefix}/hr/movements/change-status-types`).auth(admin, { type: 'bearer' }).expect(200);
    expect(response.body.data).toEqual([]);
  });
  test('legacy audit history honors caller branch and admin visibility', async () => {
    const list = jest.spyOn(employeeRelationsService, 'listLegacyMovements').mockResolvedValue([]);
    await request(app).get(`${prefix}/hr/movements/legacy`).auth(staff, { type: 'bearer' }).expect(200);
    expect(list).not.toHaveBeenCalled();
    await request(app).get(`${prefix}/hr/movements/legacy`).auth(admin, { type: 'bearer' }).expect(200);
    expect(list).toHaveBeenCalledWith(null, true);
  });
  test('invalid complaint IDs return validation errors', async () => {
    await request(app).delete(`${prefix}/hr/complaints/not-a-uuid`).auth(admin, { type: 'bearer' }).expect(400);
  });
});
