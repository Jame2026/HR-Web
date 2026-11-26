import { afterAll, beforeEach, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://127.0.0.1:1/working_outside_http_test');
const store = createStore();
store.prisma.shifts = { findMany: jest.fn(async () => []) };
store.prisma.schedule_templates = { findMany: jest.fn(async () => []) };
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
  expect(store.tables.attendance_records).toHaveLength(1);
  await post('check-in', { ...gps, employee_code: 'EMP-01', reason: 'Duplicate' }).expect(400);
  const checkedOut = await post('check-out', { ...gps, record_id: result.body.data.id }).expect(200);
  expect(checkedOut.body.data).toMatchObject({ work_status: 'checked_out', status: 'done' });
  expect(store.tables.attendance_records).toHaveLength(1);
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

const officeAttendance = () => {
  const date = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Phnom_Penh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const row = {id:randomUUID(),employee_id:employeeId,date:new Date(`${date}T00:00:00Z`),
    clock_in:new Date('1970-01-01T08:00:00Z'),clock_out:null,status:'ontime',late_minutes:0,
    clock_in_latitude:11.56,clock_in_longitude:104.91,deleted_at:null};
  store.tables.attendance_records.push(row);return row;
};
test('office and outside punches update one daily row without overwriting office arrival', async () => {
  const office = officeAttendance();
  const result = await post('check-in',{...gps,employee_code:'EMP-01',reason:'Client meeting'}).expect(200);
  expect(store.tables.attendance_records).toHaveLength(1);
  expect(office.clock_in.toISOString()).toBe('1970-01-01T08:00:00.000Z');
  expect(office.clock_in_latitude).toBe(11.56);
  expect(office.late_minutes).toBe(0);
  expect(office.clock_out).toBeNull();
  expect(office.notes).toContain('Office + Outside');
  await post('check-out',{...gps,record_id:result.body.data.id,finish_day:true,early_reason:'Appointment'}).expect(200);
  expect(store.tables.attendance_records).toHaveLength(1);
  expect(office.clock_out).toBeInstanceOf(Date);
  expect(office.current_status).toBe('checked_out');
  expect(office.clock_out_latitude).toBe(gps.latitude);
});
test('returning to office ends only the outside session', async () => {
  const office = officeAttendance();
  const result = await post('check-in',{...gps,employee_code:'EMP-01'}).expect(200);
  await post('check-out',{...gps,record_id:result.body.data.id,finish_day:false}).expect(200);
  expect(office.clock_out).toBeNull();
  expect(office.current_status).toBe('working');
  expect(office.early_leave_minutes).toBeUndefined();
});
test('attendance failure rolls back the outside punch', async () => {
  store.prisma.attendance_records.upsert.mockRejectedValueOnce(new Error('Injected attendance failure'));
  await post('check-in',{...gps,employee_code:'EMP-01'}).expect(500);
  expect(store.tables.working_outside).toEqual([]);
  expect(store.tables.attendance_records).toEqual([]);
});
test('completed daily attendance prevents creating another outside session', async () => {
  const office = officeAttendance();office.clock_out=new Date('1970-01-01T17:00:00Z');
  await post('check-in',{...gps,employee_code:'EMP-01'}).expect(409);
  expect(store.tables.working_outside).toEqual([]);
});

test('a historical outside session can end without changing today, and failed day-end checkout rolls back', async () => {
  const row = assignment();row.work_status='checked_in';row.work_checked_in_at=new Date(Date.now()-86400000);
  await post('check-out',{...gps,record_id:row.id,finish_day:true}).expect(400);
  expect(store.tables.working_outside.find(item=>item.id===row.id).work_status).toBe('checked_in');
  expect(store.tables.attendance_records).toEqual([]);
  await post('check-out',{...gps,record_id:row.id,finish_day:false}).expect(200);
  expect(store.tables.attendance_records).toEqual([]);
});
test('a legacy session can end after attendance was separately closed', async () => {
  const office = officeAttendance();office.clock_out=new Date('1970-01-01T17:00:00Z');
  const row = assignment();row.work_status='checked_in';row.work_checked_in_at=new Date();
  await post('check-out',{...gps,record_id:row.id,finish_day:false}).expect(200);
  expect(office.clock_out.toISOString()).toBe('1970-01-01T17:00:00.000Z');
  expect(office.notes).toBeUndefined();
});
