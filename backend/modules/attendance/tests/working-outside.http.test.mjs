import { afterAll, beforeEach, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://127.0.0.1:1/working_outside_http_test');
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
const employeeId = randomUUID(), branchId = randomUUID();
let token;
const gps = { latitude: 11.55, longitude: 104.92, accuracy_m: 5 };
afterAll(() => cacheService.clear());
beforeEach(async () => {
  store.reset(); cacheService.clear();
  const email = 'outside-staff@example.invalid';
  store.tables.employees.push({ id: employeeId, email, employee_code: 'EMP-01', branch_id: branchId, deleted_at: null, status: 'active' });
  store.tables.user_role_assignments.push({ user_id: employeeId, email, deleted_at: null, app_roles: { name: 'Employee', category: 'employee', is_admin: false, branch_id: branchId, allowed_modules: ['working-outside'] } });
  token = (await tokenService.createSession({ id: employeeId, email })).accessToken;
});
const post = (path, body) => request(app).post(`/api/working-outside/${path}`).auth(token, { type: 'bearer' }).send(body);
const assignment = (status = 'in_progress') => {
  const row = { id: randomUUID(), employee_id: employeeId, assigned_by: employeeId, title: 'Assigned site visit', description: 'Attachment: https://files.example.com/plan.pdf', status, work_status: null, deleted_at: null };
  store.tables.working_outside.push(row); return row;
};
test('direct GPS check-in creates its own session and preserves pending and planned assignments', async () => {
  const pending = assignment('blocked'), planned = assignment();
  const result = await post('check-in', { ...gps, employee_code: 'EMP-01', reason: 'Client meeting', media_urls: ['https://files.example.com/report.pdf'] }).expect(200);
  expect(result.body.data).toMatchObject({ title: 'Client meeting', work_status: 'checked_in', description: 'Client meeting' });
  expect(result.body.data.id).not.toBe(pending.id); expect(result.body.data.id).not.toBe(planned.id);
  expect(pending.work_status).toBeNull(); expect(planned.work_status).toBeNull();
  expect(store.tables.attendance_records).toEqual([]);
  await post('check-in', { ...gps, employee_code: 'EMP-01', reason: 'Duplicate' }).expect(400);
  const checkedOut = await post('check-out', { ...gps, record_id: result.body.data.id }).expect(200);
  expect(checkedOut.body.data).toMatchObject({ work_status: 'checked_out', status: 'done' });
  expect(store.tables.attendance_records).toEqual([]);
});
test('an explicit assignment retains its title, attachment and metadata when adding a check-in reason', async () => {
  const row = assignment();
  const result = await post('check-in', { ...gps, record_id: row.id, reason: 'Customer requested support' }).expect(200);
  expect(result.body.data.title).toBe(row.title);
  expect(result.body.data.description).toContain('Attachment: https://files.example.com/plan.pdf');
  expect(result.body.data.description).toContain('Check-in reason: Customer requested support');
});
test.each(['blocked', 'pending', 'pending_approval', 'cancelled', 'rejected', 'done'])('%s records cannot be checked in by ID', async status => {
  const row = assignment(status);
  await post('check-in', { ...gps, record_id: row.id, reason: 'Site visit' }).expect(400);
  expect(store.tables.working_outside.find(item => item.id === row.id).work_status).toBeNull();
});
test('a session belonging to another employee cannot be punched by code', async () => {
  store.tables.employees.push({ id: randomUUID(), employee_code: 'OTHER', branch_id: randomUUID(), deleted_at: null });
  await post('check-in', { ...gps, employee_code: 'OTHER', reason: 'Visit' }).expect(403);
  expect(store.tables.working_outside).toEqual([]);
});
