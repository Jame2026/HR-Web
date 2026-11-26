import { afterAll, beforeEach, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';
configureEnvironment('postgresql://127.0.0.1:1/outside_checkout_http_test');
const store = createStore();
store.prisma.shifts = { findMany: jest.fn(async () => []) };
store.prisma.schedule_templates = { findMany: jest.fn(async () => []) };
store.prisma.tasks = { findMany: jest.fn(async () => []) };
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
const employeeId = randomUUID();let token;
const gps = {latitude:11.55,longitude:104.92,accuracy:5,reason:'Finishing a client visit',earlyReason:'Appointment'};
const post = (body = gps) => request(app).post('/api/attendance/outside-check-out').auth(token,{type:'bearer'}).send(body);
const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Phnom_Penh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const attendance = (id = employeeId) => {
 const row = {id:randomUUID(),employee_id:id,date:new Date(`${today()}T00:00:00Z`),clock_in:new Date('1970-01-01T08:00:00Z'),clock_out:null,
  status:'ontime',late_minutes:0,clock_in_latitude:11.56,clock_in_longitude:104.91,deleted_at:null};
 store.tables.attendance_records.push(row);return row;
};
afterAll(()=>cacheService.clear());
beforeEach(async()=>{
 store.reset();cacheService.clear();
 const email='staff@example.invalid';
 store.tables.employees.push({id:employeeId,email,employee_code:'EMP-01',deleted_at:null,status:'active'});
 store.tables.user_role_assignments.push({user_id:employeeId,email,deleted_at:null,app_roles:{name:'Employee',category:'employee',is_admin:false,allowed_modules:['attendance']}});
 token=(await tokenService.createSession({id:employeeId,email})).accessToken;
});
test('outside checkout closes the signed-in employee day without any outside session',async()=>{
 const office=attendance();
 const result=await post().expect(200);
 expect(result.body.data.record.id).toBe(office.id);
 expect(office.clock_in.toISOString()).toBe('1970-01-01T08:00:00.000Z');
 expect(office.clock_in_latitude).toBe(11.56);expect(office.status).toBe('ontime');
 expect(office.clock_out).toBeInstanceOf(Date);expect(office.clock_out_latitude).toBe(gps.latitude);
 expect(office.clock_out_accuracy_m).toBe(5);expect(office.current_status).toBe('checked_out');
 expect(office.notes).toContain('[Checkout location] Outside');
 expect(office.notes).toContain('Finishing a client visit');
 expect(store.tables.attendance_records).toHaveLength(1);expect(store.tables.working_outside).toEqual([]);
});
test('outside checkout requires a prior daily check-in',async()=>{
 await post().expect(400);expect(store.tables.attendance_records).toEqual([]);expect(store.tables.working_outside).toEqual([]);
});
test('outside checkout does not overwrite a completed day',async()=>{
 const row=attendance();row.clock_out=new Date('1970-01-01T17:00:00Z');
 await post().expect(409);expect(row.clock_out.toISOString()).toBe('1970-01-01T17:00:00.000Z');
});
test.each([{...gps,reason:' '},{...gps,accuracy:-1},{...gps,latitude:91},{...gps,latitude:0,longitude:0},{...gps,employeeId:randomUUID()},{...gps,clock_out:'17:00:00'}])('rejects invalid input or client-owned identity/time: %j',async body=>{
 attendance();await post(body).expect(400);
 expect(store.tables.attendance_records[0].clock_out).toBeNull();
});
test('cannot check out another employee via their attendance',async()=>{
 const row=attendance(randomUUID());await post().expect(400);expect(row.clock_out).toBeNull();
});
test('does not strand an existing dedicated outside session',async()=>{
 const row=attendance();store.tables.working_outside.push({id:randomUUID(),employee_id:employeeId,deleted_at:null,work_status:'checked_in'});
 await post().expect(409);expect(row.clock_out).toBeNull();expect(store.tables.working_outside[0].work_status).toBe('checked_in');
});
