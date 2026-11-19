import { beforeEach, describe, test, expect, jest, afterAll } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from './support/store.mjs';

configureEnvironment('postgresql://127.0.0.1:1/employees_http_test');
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
const { cacheService } = await import('../../../services/cache.service.js');
const branchA = randomUUID(), branchB = randomUUID();
const ids = { admin: randomUUID(), manager: randomUUID(), staff: randomUUID(), peer: randomUUID(), other: randomUUID(), deleted: randomUUID() };
const fieldId = randomUUID();
let tokens;
let network = 0;
afterAll(() => cacheService.clear());
beforeEach(async () => {
  store.reset(); cacheService.clear();
  for (const [name, id] of Object.entries(ids)) store.tables.employees.push({
    id, first_name: name, last_name: 'Fixture', full_name: `${name} Fixture`, employee_code: name.toUpperCase(),
    email: `${name}@example.invalid`, role: 'STAFF', branch_id: name === 'other' ? branchB : branchA,
    deleted_at: name === 'deleted' ? new Date() : null, status: 'active', phone: null, basic_salary: 2500,
    national_id_number: 'private-national-id', join_date: new Date('2025-01-02T00:00:00Z'), created_at: new Date(),
    branches: null, work_locations: null, candidate_id: null, candidate_code: null,
  });
  store.tables.employee_field_settings.push({ id: fieldId, field_key: 'phone', display_order: 1, is_enabled: true, is_required: false });
  tokens = {};
  for (const name of ['admin', 'manager', 'staff']) {
    const user = { id: ids[name], email: `${name}@example.invalid` };
    const role = { id: randomUUID(), name, is_admin: name === 'admin', branch_id: name === 'admin' ? null : branchA, allowed_modules: name === 'admin' ? ['*'] : name === 'manager' ? ['employees'] : [] };
    store.tables.user_role_assignments.push({ user_id: user.id, email: user.email, deleted_at: null, app_roles: role });
    tokens[name] = (await tokenService.createSession(user)).accessToken;
  }
});

describe.each(['/api', '/api/v1'])('%s Employees HTTP contract', prefix => {
  const api = (method, endpoint = '', role = 'admin') => {
    const req = request(app)[method](`${prefix}/employees${endpoint}`).set('x-forwarded-for', `198.19.${Math.floor(network / 250)}.${++network % 250 + 1}`);
    return role ? req.auth(tokens[role], { type: 'bearer' }) : req;
  };
  test.each(['', '/directory', '/settings', '/field-settings', '/rate-items', '/me/profile-data'])('%s rejects unauthenticated reads', async endpoint => { await api('get', endpoint, null).expect(401); });
  test('creates an employee using legacy field aliases', async () => {
    const res = await api('post').send({ employee_code: 'NEW', first_name: 'New', last_name: 'Person', branch_id: branchA }).expect(201);
    expect(res.body).toMatchObject({ success: true, data: { employee_code: 'NEW', first_name: 'New', role: 'STAFF' } });
    expect(store.prisma.employees.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ branch_id: branchA }) }));
  });
  test('duplicate employee code returns conflict', async () => {
    expect((await api('post').send({ employeeCode: 'PEER', firstName: 'New', lastName: 'Person' })).status).toBe(409);
  });
  test('creation rejects malformed data and unauthorized callers', async () => {
    expect((await api('post').send({})).status).toBe(400);
    expect((await api('post', '', 'staff').send({ employeeCode: 'NEW', firstName: 'New', lastName: 'Person', branchId: branchA })).status).toBe(403);
    expect((await api('post', '', 'manager').send({ employeeCode: 'NEW', firstName: 'New', lastName: 'Person', branchId: branchB })).status).toBe(403);
  });
  test('list preserves search and pagination metadata', async () => {
    const res = await api('get', '?search=peer&page=1&limit=1').expect(200);
    expect(res.body.data).toHaveLength(1); expect(res.body.data[0].id).toBe(ids.peer);
    expect(res.body.pagination).toMatchObject({ page: 1, limit: 1, total: 1, totalPages: 1 });
    expect(store.prisma.employees.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 0, take: 1, where: expect.objectContaining({ deleted_at: null, OR: expect.any(Array) }) }));
  });
  test('staff sees basic peer fields and full own fields', async () => {
    const peer = await api('get', `/${ids.peer}`, 'staff').expect(200);
    expect(peer.body.data).not.toHaveProperty('basic_salary'); expect(peer.body.data).not.toHaveProperty('national_id_number');
    const own = await api('get', `/${ids.staff}`, 'staff').expect(200);
    expect(own.body.data.basic_salary).toBe(2500); expect(own.body.data.join_date).toBe('2025-01-02');
  });
  test('directory scopes branch managers and rejects foreign branch filters', async () => {
    const res = await api('get', '/directory?includeDeleted=true', 'manager').expect(200);
    expect(res.body.data.every(row => row.branch_id === branchA && !row.deleted_at)).toBe(true);
    await api('get', `/directory?branchId=${branchB}`, 'manager').expect(403);
    await api('get', '/directory', 'staff').expect(403);
  });
  test('directory search and employee-code filters survive migration', async () => {
    const res = await api('get', '/directory?search=peer&employeeCode=PEER').expect(200);
    expect(res.body.data.map(row => row.id)).toEqual([ids.peer]);
    expect(store.prisma.employees.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 40, where: expect.objectContaining({ employee_code: 'PEER', AND: expect.any(Array) }) }));
  });
  test('only global callers may include deleted directory rows', async () => {
    const res = await api('get', '/directory?includeDeleted=true').expect(200);
    expect(res.body.data.some(row => row.id === ids.deleted)).toBe(true);
    await api('get', `/${ids.deleted}`).expect(404);
  });
  test('self-service update permits personal fields and rejects pay/job edits', async () => {
    await api('put', `/${ids.staff}`, 'staff').send({ current_address: 'New address' }).expect(200);
    expect(store.tables.employees.find(row => row.id === ids.staff).current_address).toBe('New address');
    await api('put', `/${ids.staff}`, 'staff').send({ basic_salary: 10 }).expect(403);
    await api('put', `/${ids.staff}`, 'staff').send({ first_name: 'Changed' }).expect(403);
  });
  test('manager updates require employee scope and separate payroll permission', async () => {
    expect((await api('put', `/${ids.peer}`, 'manager').send({ department: 'Engineering' })).status).toBe(200);
    expect((await api('put', `/${ids.other}`, 'manager').send({ department: 'Engineering' })).status).toBe(403);
    expect((await api('put', `/${ids.peer}`, 'manager').send({ basic_salary: 20 })).status).toBe(403);
  });
  test('editing joining info refreshes the Join record while no change status exists', async () => {
    const joinId = randomUUID();
    const joinRow = () => store.tables.employee_movements.find(row => row.id === joinId);
    store.tables.employee_movements.push({
      id: joinId, employee_id: ids.peer, movement_type: 'change_contract', title: 'Join',
      effective_date: new Date('2025-01-02T00:00:00Z'), created_at: new Date('2025-01-02T00:00:00Z'),
      updated_at: new Date('2025-01-02T00:00:00Z'), deleted_at: null, branch_id: branchA,
      previous_values: {}, new_values: { join_date: '2025-01-02', department: 'Old dept' },
      application_status: null, employee_delta: null,
    });
    await api('put', `/${ids.peer}`).send({ department: 'Corrected dept' }).expect(200);
    expect(joinRow().new_values.department).toBe('Corrected dept');
    expect(joinRow().new_values.join_date).toBe('2025-01-02'); // untouched joining date is preserved

    // Once a change status exists the employee row belongs to it: joining history stays frozen.
    store.tables.employee_movements.push({
      id: randomUUID(), employee_id: ids.peer, movement_type: 'transfer', title: 'Department Transfer',
      effective_date: new Date('2026-01-01T00:00:00Z'), created_at: new Date('2026-01-01T00:00:00Z'),
      updated_at: new Date('2026-01-01T00:00:00Z'), deleted_at: null, branch_id: branchA,
      previous_values: {}, new_values: { department: 'From change status' }, application_status: 'applied', employee_delta: null,
    });
    await api('put', `/${ids.peer}`).send({ department: 'Later profile edit' }).expect(200);
    expect(joinRow().new_values.department).toBe('Corrected dept');
  });
  test('protected fields, self-manager references and missing records are rejected', async () => {
    expect((await api('put', `/${ids.peer}`).send({ id: randomUUID() })).status).toBe(400);
    expect((await api('put', `/${ids.peer}`).send({ reports_to: ids.peer })).status).toBe(400);
    expect((await api('put', `/${randomUUID()}`).send({ department: 'Engineering' })).status).toBe(404);
  });
  test('status update retains transaction and audit behavior', async () => {
    await api('post', `/${ids.peer}/status`).send({ status: 'inactive' }).expect(200);
    expect(store.tables.employees.find(row => row.id === ids.peer).status).toBe('inactive');
    expect(store.tables.audit_logs.at(-1)).toMatchObject({ module: 'employees', entity_id: ids.peer, action: 'updated' });
  });
  test('status audit failure rolls back the employee write', async () => {
    store.failAudit(); await api('post', `/${ids.peer}/status`).send({ status: 'inactive' }).expect(500);
    expect(store.tables.employees.find(row => row.id === ids.peer).status).toBe('active');
  });
  test('bulk delete deduplicates IDs, soft-deletes and audits', async () => {
    const res = await api('post', '/bulk-delete').send({ ids: [ids.peer, ids.peer] }).expect(200);
    expect(res.body.data.count).toBe(1); expect(store.tables.employees.find(row => row.id === ids.peer).deleted_at).toBeInstanceOf(Date);
    expect(store.tables.audit_logs.some(row => row.entity_id === ids.peer && row.action === 'deleted')).toBe(true);
  });
  test('deleting an employee also removes their Join and change status history', async () => {
    const joinId = randomUUID(), changeId = randomUUID();
    for (const [id, title, status] of [[joinId, 'Join', null], [changeId, 'Department Transfer', 'applied']]) {
      store.tables.employee_movements.push({
        id, employee_id: ids.peer, movement_type: 'change_contract', title,
        effective_date: new Date('2025-01-02T00:00:00Z'), created_at: new Date('2025-01-02T00:00:00Z'),
        updated_at: new Date('2025-01-02T00:00:00Z'), deleted_at: null, branch_id: branchA,
        previous_values: {}, new_values: {}, application_status: status, employee_delta: null,
      });
    }
    // Another employee's history must survive.
    const otherId = randomUUID();
    store.tables.employee_movements.push({
      id: otherId, employee_id: ids.staff, movement_type: 'change_contract', title: 'Join',
      effective_date: new Date('2025-01-02T00:00:00Z'), created_at: new Date('2025-01-02T00:00:00Z'),
      updated_at: new Date('2025-01-02T00:00:00Z'), deleted_at: null, branch_id: branchA,
      previous_values: {}, new_values: {}, application_status: null, employee_delta: null,
    });

    await api('post', '/bulk-delete').send({ ids: [ids.peer] }).expect(200);

    const movement = (id) => store.tables.employee_movements.find(row => row.id === id);
    expect(movement(joinId).deleted_at).toBeInstanceOf(Date);
    expect(movement(changeId).deleted_at).toBeInstanceOf(Date);
    expect(movement(otherId).deleted_at).toBeNull();
  });
  test('bulk delete denies mixed branch batches before any write', async () => {
    await api('post', '/bulk-delete', 'manager').send({ ids: [ids.peer, ids.other] }).expect(403);
    expect(store.tables.employees.find(row => row.id === ids.peer).deleted_at).toBeNull();
    await api('post', '/bulk-delete').send({ ids: [] }).expect(400);
  });
  test('bulk delete audit failure rolls back all soft deletes', async () => {
    store.failAudit(); await api('post', '/bulk-delete').send({ ids: [ids.peer, ids.other] }).expect(500);
    expect(store.tables.employees.filter(row => [ids.peer, ids.other].includes(row.id)).every(row => row.deleted_at === null)).toBe(true);
  });
  test('duplicate checks redact records outside the caller scope', async () => {
    const res = await api('post', '/duplicate-check', 'staff').send({ email: 'peer@example.invalid', employeeCode: 'PEER' }).expect(200);
    expect(res.body.data).toMatchObject({ email: { id: '', display_name: 'Another employee' }, phone: null, employeeCode: true });
  });
  test('field settings route takes precedence over employee IDs', async () => {
    const res = await api('get', '/field-settings').expect(200); expect(res.body.data[0].id).toBe(fieldId);
    await api('put', `/field-settings/${fieldId}`).send({ is_required: true }).expect(200);
    expect(store.tables.employee_field_settings[0].is_required).toBe(true);
    await api('put', `/field-settings/${fieldId}`, 'manager').send({ is_enabled: false }).expect(403);
  });
  test('company field visibility writes require global access', async () => {
    const body = { field_info_config: { phone: true } };
    await api('put', '/settings/field-info').send(body).expect(200);
    expect(store.tables.employee_settings[0].field_info_config).toEqual(body.field_info_config);
    await api('put', '/settings/field-info', 'manager').send(body).expect(403);
  });
  test('general settings validate inputs and preserve global-write restrictions', async () => {
    const body = {
      is_show_salary_type: 'hide', employee_restrict_age: 18, alert_passport_days: 30, alert_driver_license_days: 30,
      alert_visa_days: 30, alert_work_permit_days: 30, alert_national_id_days: 30, alert_joining_days: 7,
      alert_joining_recurring: false, alert_birthday_days: 1, alert_birthday_send_message: false,
      auto_employee_code_enabled: false, auto_employee_code_prefix: 'E', auto_employee_code_middle: '', auto_employee_code_sequence: 1,
    };
    await api('put', '/settings').send(body).expect(200);
    const read = await api('get', '/settings').expect(200); expect(read.body.data.employee_restrict_age).toBe(18);
    await api('put', '/settings', 'manager').send(body).expect(403);
    await api('get', '/settings', 'staff').expect(403);
    await api('put', '/settings').send({ ...body, employee_restrict_age: -1 }).expect(400);
  });
  test('batch import keeps its registered URL, validation and transaction', async () => {
    const imported = await api('post', '/import').send({ employees: [{ first_name: 'Imported', last_name: 'Person', full_name: 'Imported Person', employee_code: 'IMPORT' }] }).expect(201);
    expect(imported.body.data[0].full_name).toBe('Imported Person');
    expect(store.prisma.$transaction).toHaveBeenCalled();
    await api('post', '/import').send({ employees: [] }).expect(400);
  });
  test('full-form import preserves nested fields and converts scalar dates before persistence', async () => {
    const res = await api('post', '/import').send({ employees: [{
      employee_code: 'IMPORT-FULL', first_name: 'Import', last_name: 'Fixture', full_name: 'Import Fixture',
      date_of_birth: '2000-01-02', join_date: '2026-11-17', contract_effective_date: '2026-11-17',
      is_resident: false, basic_salary: 0, tax_salary: 0, contract_rate_after: 0,
      identifications: [{ identification_number: '000123', identification_type: 'Passport' }],
      family_members: [{ name: 'Fixture Parent', tax_filing: false }],
      hiring_info: { nssf_info: { identity_code: 'TEST-NSSF' }, day_in_month_value: '24' },
      rate_items: [{ name: 'Gasoline', amount: 0 }],
    }] }).expect(201);
    expect(res.body.data).toHaveLength(1);
    const employee = store.tables.employees.find(row => row.employee_code === 'IMPORT-FULL');
    expect(employee.date_of_birth).toEqual(new Date('2000-01-02T00:00:00.000Z'));
    expect(employee.join_date).toEqual(new Date('2026-11-17T00:00:00.000Z'));
    expect(employee).toMatchObject({ is_resident: false, basic_salary: 0, tax_salary: 0, contract_rate_after: 0, family_members: [{ tax_filing: false }], hiring_info: { nssf_info: { identity_code: 'TEST-NSSF' } } });
  });
  test('import rejects existing or repeated Employee IDs and rolls back the whole batch', async () => {
    const record = { first_name: 'Import', last_name: 'Fixture', full_name: 'Import Fixture' };
    const before = store.tables.employees.length;
    await api('post', '/import').send({ employees: [{ ...record, employee_code: 'IMPORT-NEW' }, { ...record, employee_code: 'PEER' }] }).expect(409);
    expect(store.tables.employees).toHaveLength(before);
    await api('post', '/import').send({ employees: [{ ...record, employee_code: 'IMPORT-REPEAT' }, { ...record, employee_code: 'import-repeat' }] }).expect(409);
    expect(store.tables.employees).toHaveLength(before);
  });
  test('import rejects malformed employee rows before creating records', async () => {
    const before = store.tables.employees.length;
    await api('post', '/import').send({ employees: [{ first_name: '', last_name: 'Fixture', employee_code: 'IMPORT-INVALID' }] }).expect(400);
    expect(store.tables.employees).toHaveLength(before);
  });
  test('rate-item CRUD preserves amount conversion, validation and audit writes', async () => {
    const created = await api('post', '/rate-items').send({ name: 'Allowance', default_amount: 12.5, remark: '', status: 'active', display_order: 1 }).expect(201);
    expect(created.body.data.default_amount).toBe(12.5); const id = created.body.data.id;
    const list = await api('get', '/rate-items').expect(200); expect(list.body.data[0].id).toBe(id);
    await api('put', `/rate-items/${id}`).send({ default_amount: 20 }).expect(200);
    await api('delete', `/rate-items/${id}`).expect(200);
    expect(store.tables.employee_rate_items).toHaveLength(0);
    await api('post', '/rate-items').send({ name: 'Invalid', default_amount: -1 }).expect(400);
    await api('get', '/rate-items', 'manager').expect(403);
  });
  test('profile data uses the authenticated employee identity', async () => {
    const res = await api('get', '/me/profile-data', 'staff').expect(200);
    expect(res.body.data.employee.id).toBe(ids.staff); expect(res.body.data.directReports).toEqual([]);
  });
  test('employee shift reader retains its reference mount and record permissions', async () => {
    const path = `${prefix}/reference/managed-shifts/employee/`;
    const empty = await request(app).get(path + ids.staff).auth(tokens.staff, { type: 'bearer' }).expect(200);
    expect(empty.body.data).toEqual({ shift_id: null, shift: null });
    await request(app).get(path + ids.other).auth(tokens.manager, { type: 'bearer' }).expect(403);
    expect(store.prisma.attendance_records.findFirst).toHaveBeenCalled();
  });
});
