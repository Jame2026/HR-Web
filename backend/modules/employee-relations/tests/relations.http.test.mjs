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
const { movementMutationService } = await import('../services/movement-mutation.service.js');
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
  test('an applied change status replaces the employee record while every history row stays frozen', async () => {
    const target = store.tables.employees.find(row => row.id === staffId);
    Object.assign(target, { department: 'Original', position: 'Assistant', join_date: new Date('2020-02-03') });
    const joinId = randomUUID();
    store.tables.employee_movements.push({
      id: joinId, employee_id: staffId, movement_type: 'change_contract', title: 'Join',
      effective_date: new Date('2020-02-03T00:00:00Z'), created_at: new Date('2020-02-03T00:00:00Z'),
      updated_at: new Date('2020-02-03T00:00:00Z'), deleted_at: null, branch_id: branch,
      previous_values: {}, new_values: { join_date: '2020-02-03', department: 'Original', position: 'Assistant' },
      application_status: null, employee_delta: null,
    });
    const snapshotJoin = () => {
      const row = store.tables.employee_movements.find(entry => entry.id === joinId);
      return {
        effective_date: new Date(row.effective_date).toISOString(),
        updated_at: new Date(row.updated_at).toISOString(),
        new_values: JSON.parse(JSON.stringify(row.new_values)),
        application_status: row.application_status,
      };
    };
    const joinBefore = snapshotJoin();

    const created = await request(app).post(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).send({
      employee_id: staffId, movement_type: 'transfer', title: 'Department Transfer', effective_date: '2026-01-01',
      previous_values: { department: 'Original', position: 'Assistant' },
      new_values: { department: 'Operations', position: 'Director' },
      employee_changes: { department: 'Operations', position: 'Director' },
    }).expect(201);
    expect(created.body.data.application_status).toBe('applied');

    // 1. The employee record now shows the applied change status.
    const employee = store.tables.employees.find(row => row.id === staffId);
    expect(employee.department).toBe('Operations');
    expect(employee.position).toBe('Director');

    // 2. The change status record keeps what the form submitted.
    const applied = store.tables.employee_movements.find(row => row.id === created.body.data.id);
    expect(applied.new_values).toMatchObject({ department: 'Operations', position: 'Director' });

    // 3. The Join record is untouched: same joining date, same snapshot, same revision.
    expect(snapshotJoin()).toEqual(joinBefore);
  });
  test('a future-dated change status stays pending until its date, leaving current employee and Join details untouched', async () => {
    store.tables.users.push({ id: adminId, email: 'admin@relations.example.invalid', deleted_at: null });
    const target = store.tables.employees.find(row => row.id === staffId);
    Object.assign(target, { department: 'Original', position: 'Assistant', join_date: new Date('2020-02-03') });
    const joinId = randomUUID();
    store.tables.employee_movements.push({
      id: joinId, employee_id: staffId, movement_type: 'change_contract', title: 'Join',
      effective_date: new Date('2020-02-03T00:00:00Z'), created_at: new Date('2020-02-03T00:00:00Z'),
      updated_at: new Date('2020-02-03T00:00:00Z'), deleted_at: null, branch_id: branch,
      previous_values: {}, new_values: { join_date: '2020-02-03', department: 'Original' },
      application_status: null, employee_delta: null,
    });
    const joinBefore = JSON.stringify({ date: new Date(store.tables.employee_movements[0].effective_date).toISOString(), values: store.tables.employee_movements[0].new_values });

    const created = await request(app).post(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).send({
      employee_id: staffId, movement_type: 'transfer', title: 'Future Transfer', effective_date: '2026-12-20',
      previous_values: { department: 'Original' },
      new_values: { department: 'Future department' },
      employee_changes: { department: 'Future department' },
    }).expect(201);
    expect(created.body.data.application_status).toBe('pending');
    expect(created.body.data.applied_at).toBeNull();
    expect(store.tables.employees.find(row => row.id === staffId).department).toBe('Original');
    // The planned record keeps exactly what the form submitted without becoming current.
    expect(store.tables.employee_movements.find(row => row.id === created.body.data.id).new_values)
      .toMatchObject({ department: 'Future department' });
    // The Join history is untouched either way.
    const joinNow = store.tables.employee_movements.find(row => row.id === joinId);
    expect(JSON.stringify({ date: new Date(joinNow.effective_date).toISOString(), values: joinNow.new_values })).toBe(joinBefore);

    // When the Cambodia business date arrives, the same validated path applies the planned values.
    const handled = await movementMutationService.applyScheduled(created.body.data.id, new Date('2026-12-20T00:00:00Z'));
    expect(handled).toBe(true);
    expect(store.tables.employee_movements.find(row => row.id === created.body.data.id).application_error).toBeNull();
    expect(store.tables.employees.find(row => row.id === staffId).department).toBe('Future department');
    expect(store.tables.employee_movements.find(row => row.id === created.body.data.id).application_status).toBe('applied');
    expect(JSON.stringify({ date: new Date(joinNow.effective_date).toISOString(), values: joinNow.new_values })).toBe(joinBefore);
  });
  test('deleting an applied movement reverses only fields edited since it applied', async () => {
    const target = store.tables.employees.find(row => row.id === staffId);
    Object.assign(target, { department: 'Original', position: 'Assistant' });
    const created = await request(app).post(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).send({
      employee_id: staffId, movement_type: 'transfer', title: 'Department Transfer', effective_date: '2026-01-01',
      previous_values: { department: 'Original', position: 'Assistant' },
      new_values: { department: 'Operations', position: 'Director' },
      employee_changes: { department: 'Operations', position: 'Director' },
    }).expect(201);
    expect(target.department).toBe('Operations');

    // A later employee profile edit is not recorded as a movement, so it must survive the delete.
    target.position = 'Senior Director';
    const revision = encodeURIComponent(new Date(created.body.data.updated_at).toISOString());
    await request(app)
      .delete(`${prefix}/hr/movements/${created.body.data.id}?expected_updated_at=${revision}`)
      .auth(admin, { type: 'bearer' }).expect(200);

    const current = store.tables.employees.find(row => row.id === staffId);
    expect(current.department).toBe('Original');      // untouched field is reversed
    expect(current.position).toBe('Senior Director'); // newer employee edit wins
    expect(store.tables.employee_movements[0].deleted_at).toBeInstanceOf(Date);
  });
  test('correcting a Join record updates the employee joining info while no change status exists', async () => {
    const target = store.tables.employees.find(row => row.id === staffId);
    Object.assign(target, { join_date: new Date('2020-02-03'), start_date: new Date('2020-02-03'), department: 'Wrong dept', position: 'Wrong role' });
    const join = await request(app).post(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).send({
      employee_id: staffId, movement_type: 'change_contract', title: 'Join', effective_date: '2020-02-03',
      previous_values: {}, new_values: { join_date: '2020-02-03' },
    }).expect(201);

    const revision = encodeURIComponent(new Date(join.body.data.updated_at).toISOString());
    const corrected = await request(app).put(`${prefix}/hr/movements/${join.body.data.id}?expected_updated_at=${revision}`)
      .auth(admin, { type: 'bearer' }).send({
        expected_updated_at: new Date(join.body.data.updated_at).toISOString(),
        effective_date: '2020-02-04',
        new_values: { department: 'Correct dept', position: 'Correct role' },
        employee_changes: { department: 'Correct dept', position: 'Correct role' },
      }).expect(200);

    // History keeps the correction and the joining date.
    expect(corrected.body.data.effective_date.slice(0, 10)).toBe('2020-02-04');
    expect(corrected.body.data.new_values).toMatchObject({ join_date: '2020-02-04', department: 'Correct dept', position: 'Correct role' });
    // No change status exists, so the employee row follows the correction.
    const current = store.tables.employees.find(row => row.id === staffId);
    expect(current.department).toBe('Correct dept');
    expect(current.position).toBe('Correct role');
    expect(current.join_date.toISOString().slice(0, 10)).toBe('2020-02-04');
  });
  test('a Join correction keeps picked references and their labels consistent', async () => {
    const newBranch = randomUUID();
    store.tables.branches.push({ id: newBranch, name: 'Head Office', deleted_at: null });
    const target = store.tables.employees.find(row => row.id === staffId);
    Object.assign(target, { join_date: new Date('2020-02-03'), branch_id: branch, bu_full_name: 'Old BU' });
    const join = await request(app).post(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).send({
      employee_id: staffId, movement_type: 'change_contract', title: 'Join', effective_date: '2020-02-03',
      previous_values: {}, new_values: { join_date: '2020-02-03' },
    }).expect(201);

    const revision = encodeURIComponent(new Date(join.body.data.updated_at).toISOString());
    await request(app).put(`${prefix}/hr/movements/${join.body.data.id}?expected_updated_at=${revision}`)
      .auth(admin, { type: 'bearer' }).send({
        expected_updated_at: new Date(join.body.data.updated_at).toISOString(),
        // The form sends the picked branch id together with its label.
        employee_changes: { branch_id: newBranch, bu_full_name: 'Head Office' },
        new_values: { bu_full_name: 'Head Office' },
      }).expect(200);

    // Both sides of the reference move together: never a label without its id.
    const current = store.tables.employees.find(row => row.id === staffId);
    expect(current.branch_id).toBe(newBranch);
    expect(current.bu_full_name).toBe('Head Office');
  });
  test('correcting a Join record leaves employee details alone once a change status owns them', async () => {
    const target = store.tables.employees.find(row => row.id === staffId);
    Object.assign(target, { join_date: new Date('2020-02-03'), department: 'From change status', position: 'From change status' });
    const join = await request(app).post(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).send({
      employee_id: staffId, movement_type: 'change_contract', title: 'Join', effective_date: '2020-02-03',
      previous_values: {}, new_values: { join_date: '2020-02-03' },
    }).expect(201);
    await request(app).post(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).send({
      employee_id: staffId, movement_type: 'transfer', title: 'Department Transfer', effective_date: '2026-01-01',
      previous_values: { department: 'From change status' }, new_values: { department: 'Operations' },
      employee_changes: { department: 'Operations' },
    }).expect(201);

    const revision = encodeURIComponent(new Date(join.body.data.updated_at).toISOString());
    const corrected = await request(app).put(`${prefix}/hr/movements/${join.body.data.id}?expected_updated_at=${revision}`)
      .auth(admin, { type: 'bearer' }).send({
        expected_updated_at: new Date(join.body.data.updated_at).toISOString(),
        new_values: { department: 'Corrected join dept' },
        employee_changes: { department: 'Corrected join dept' },
      }).expect(200);

    expect(corrected.body.data.new_values).toMatchObject({ department: 'Corrected join dept' });
    const current = store.tables.employees.find(row => row.id === staffId);
    expect(current.department).toBe('Operations'); // change status wins
    expect(current.join_date.toISOString().slice(0, 10)).toBe('2020-02-03'); // untouched
  });
  test('legacy movement deltas with display aliases still delete instead of returning 400', async () => {
    const target = store.tables.employees.find(row => row.id === staffId);
    Object.assign(target, { department: 'Original', position: 'Assistant' });
    const created = await request(app).post(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).send({
      employee_id: staffId, movement_type: 'transfer', title: 'Department Transfer', effective_date: '2026-01-01',
      previous_values: { department: 'Original' },
      new_values: { department: 'Operations' },
      employee_changes: { department: 'Operations' },
    }).expect(201);

    // Older records stored display aliases (not writable columns) alongside real fields.
    const stored = store.tables.employee_movements[0];
    stored.employee_delta = {
      ...stored.employee_delta,
      salary: { before: 500, after: 900 },
      designation: { before: 'Assistant', after: 'Director' },
    };
    const revision = encodeURIComponent(new Date(created.body.data.updated_at).toISOString());
    await request(app)
      .delete(`${prefix}/hr/movements/${created.body.data.id}?expected_updated_at=${revision}`)
      .auth(admin, { type: 'bearer' }).expect(200);

    expect(store.tables.employees.find(row => row.id === staffId).department).toBe('Original');
    expect(store.tables.employee_movements[0].deleted_at).toBeInstanceOf(Date);
  });
  test('deleting an applied movement with stored contract dates restores them and succeeds', async () => {
    const target = store.tables.employees.find(row => row.id === staffId);
    Object.assign(target, { department: 'Original', contract_end_date: '2026-12-31' });
    const created = await request(app).post(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).send({
      employee_id: staffId, movement_type: 'change_contract', title: 'Contract Renewal',
      effective_date: '2026-01-01',
      previous_values: { department: 'Original', contract_end_date: '2026-12-31' },
      new_values: { department: 'Operations', contract_end_date: '2027-12-31' },
      employee_changes: { department: 'Operations', contract_end_date: '2027-12-31' },
    }).expect(201);

    // Stored snapshots keep date-only strings; re-parsing a normalized timestamp must not 400.
    const revision = encodeURIComponent(new Date(created.body.data.updated_at).toISOString());
    await request(app)
      .delete(`${prefix}/hr/movements/${created.body.data.id}?expected_updated_at=${revision}`)
      .auth(admin, { type: 'bearer' }).expect(200);

    const current = store.tables.employees.find(row => row.id === staffId);
    expect(current.department).toBe('Original');
    expect(new Date(current.contract_end_date).toISOString().slice(0, 10)).toBe('2026-12-31');
    expect(store.tables.employee_movements[0].deleted_at).toBeInstanceOf(Date);
  });
  test('a Join record always keeps its joining date even when the snapshot is empty', async () => {
    const target = store.tables.employees.find(row => row.id === staffId);
    Object.assign(target, { join_date: new Date('2020-02-03') });
    const created = await request(app).post(`${prefix}/hr/movements`).auth(admin, { type: 'bearer' }).send({
      employee_id: staffId, movement_type: 'change_contract', title: 'Join', effective_date: '2020-02-03',
      previous_values: {}, new_values: {},
    }).expect(201);
    expect(created.body.data.new_values).toMatchObject({ join_date: '2020-02-03' });
  });
  test('movement patch parsing is idempotent for contract dates', async () => {
    const { parseMovementPatch } = await import('../policies/movement-patch-policy.js');
    for (const value of ['2026-12-31', '2026-12-31T00:00:00.000Z']) {
      const once = parseMovementPatch({ contract_end_date: value, contract_effective_date: '2026-01-01' });
      const twice = parseMovementPatch(once);
      expect(twice).toEqual(once);
    }
    expect(() => parseMovementPatch({ contract_end_date: '31/12/2026' })).toThrow(/valid date/);
    expect(() => parseMovementPatch({ contract_end_date: '2026-02-30' })).toThrow(/valid date/);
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
