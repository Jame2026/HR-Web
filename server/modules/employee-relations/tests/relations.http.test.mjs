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
const { employeeRelationsService } = await import('../../../services/employee-relations.service.js');
const { recordRouterService } = await import('../../../services/record-router.service.js');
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
    const row = { id, employee_id: staffId, deleted_at: null, employees: { id: staffId, branch_id: branch } };
    jest.spyOn(recordRouterService, 'findFirst').mockImplementation(async (_model, args) => row.deleted_at ? null : row);
    const update = jest.spyOn(recordRouterService, 'update').mockImplementation(async (model, { data }) => {
      expect(model).toBe('employee_movements');
      expect(data).not.toHaveProperty('deleted_by');
      expect(data.deleted_at).toBeInstanceOf(Date);
      Object.assign(row, data);
      return row;
    });
    const list = jest.spyOn(recordRouterService, 'findMany').mockImplementation(async (_model, { where }) => {
      expect(where.deleted_at).toBeNull();
      return row.deleted_at ? [] : [row];
    });
    await request(app).delete(`${prefix}/hr/movements/${id}`).auth(admin, { type: 'bearer' }).expect(200);
    expect(update).toHaveBeenCalledTimes(1);
    const response = await request(app).get(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).expect(200);
    expect(response.body.data).toEqual([]);
    expect(list).toHaveBeenCalledTimes(1);
    await request(app).delete(`${prefix}/hr/movements/${id}`).auth(admin, { type: 'bearer' }).expect(404);
    expect(update).toHaveBeenCalledTimes(1);
  });
  test('staff cannot delete a movement without management permission', async () => {
    const id = randomUUID();
    jest.spyOn(recordRouterService, 'findFirst').mockResolvedValue({ id, employees: { id: adminId, branch_id: branch } });
    const update = jest.spyOn(recordRouterService, 'update');
    await request(app).delete(`${prefix}/hr/movements/${id}`).auth(staff, { type: 'bearer' }).expect(403);
    expect(update).not.toHaveBeenCalled();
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
    await request(app).patch(`${prefix}/hr/complaints/${complaintId}`).auth(staff, { type: 'bearer' }).send({ status: 'pending' }).expect(403);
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
