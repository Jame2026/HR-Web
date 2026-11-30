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
const gps = {latitude:11.55,longitude:104.92,accuracy:5,reason:'Finishing a client visit',attachment:{name:'visit.pdf',url:'https://files.example.com/visit.pdf'},earlyReason:'Appointment'};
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

const officePost = (body) => request(app).post('/api/attendance/check-out').auth(token,{type:'bearer'}).send(body);
function outsideMorning() {
 const row=attendance();row.notes='[Work location] Outside';row.current_status='outside_work';
 const session={id:randomUUID(),employee_id:employeeId,assigned_by:employeeId,deleted_at:null,status:'in_progress',work_status:'checked_in',work_checked_in_at:new Date(),title:'Outside morning'};
 store.tables.working_outside.push(session);
 const employee=store.tables.employees.find(e=>e.id===employeeId);
 employee.branches={name:'Office',latitude:11.55,longitude:104.92,geofence_radius_m:100};
 return {row,session};
}
const officeFix = () => ({latitude:11.55,longitude:104.92,accuracy:5,timestamp:Date.now(),closeOutsideSession:true,earlyReason:'Appointment'});
test('office GPS checkout ends an outside morning and daily attendance together',async()=>{
 const {row,session}=outsideMorning();
 await officePost(officeFix()).expect(200);
 expect(session.work_status).toBe('checked_out');expect(session.work_check_out_address).toBe('Office');
 expect(session.work_check_out_lat).toBe(11.55);expect(row.clock_out).toBeInstanceOf(Date);
 expect(row.clock_in.toISOString()).toBe('1970-01-01T08:00:00.000Z');expect(row.status).toBe('ontime');
 expect(row.notes).toContain('[Checkout location] Office');expect(row.notes).not.toContain('[Checkout location] Outside');
 expect(store.tables.attendance_records).toHaveLength(1);
});
test.each([
 {latitude:13,longitude:105}, {accuracy:1000}, {timestamp:1}, {timestamp:Date.now()+3600000}, {timestamp:null},
 {latitude:91},{longitude:181},{accuracy:-1},
])('rejects outside, stale or inaccurate fixes without ending either record: %j',async changes=>{
 const {row,session}=outsideMorning();
 await officePost({...officeFix(),...changes}).expect(400);
 expect(store.tables.attendance_records.find(r=>r.id===row.id).clock_out).toBeNull();
 expect(store.tables.working_outside.find(s=>s.id===session.id).work_status).toBe('checked_in');
});
test('requires explicit session completion intent and configured office coordinates',async()=>{
 const {session}=outsideMorning();
 await officePost({...officeFix(),closeOutsideSession:false}).expect(409);
 store.tables.employees.find(e=>e.id===employeeId).branches=null;
 await officePost(officeFix()).expect(400);
 expect(store.tables.working_outside.find(s=>s.id===session.id).work_status).toBe('checked_in');
});
test('attendance persistence failure rolls back closing the outside session',async()=>{
 const {row,session}=outsideMorning();
 store.prisma.attendance_records.update.mockRejectedValueOnce(new Error('Injected attendance failure'));
 await officePost(officeFix()).expect(500);
 expect(store.tables.working_outside.find(s=>s.id===session.id).work_status).toBe('checked_in');
 expect(store.tables.attendance_records.find(r=>r.id===row.id).clock_out).toBeNull();
});
test('another employee outside session remains unchanged',async()=>{
 const row=attendance();
 const other={id:randomUUID(),employee_id:randomUUID(),deleted_at:null,work_status:'checked_in'};store.tables.working_outside.push(other);
 await officePost(officeFix()).expect(200);
 expect(row.clock_out).toBeInstanceOf(Date);expect(other.work_status).toBe('checked_in');
});
test('historical sessions are not silently closed as part of todays checkout',async()=>{
 const {row,session}=outsideMorning();session.work_checked_in_at=new Date(Date.now()-86400000);
 await officePost(officeFix()).expect(400);
 expect(row.clock_out).toBeNull();expect(session.work_status).toBe('checked_in');
});


test('guided outside checkout requires evidence and stores it with reason and location on the original office record', async () => {
 const row=attendance();
 const {attachment,...missingEvidence}=gps;
 await post(missingEvidence).expect(400);
 await post({...gps,attachment:{name:'proof.pdf',url:'javascript:alert(1)'}}).expect(400);
 await post({...gps,attachment:{name:' ',url:'https://files.example.com/proof.pdf'}}).expect(400);
 expect(store.tables.attendance_records[0].clock_out).toBeNull();
 await post({...gps,address:'Client office, Phnom Penh'}).expect(200);
 expect(row.notes).toContain('Outside checkout evidence: https://files.example.com/visit.pdf');
 expect(row.notes).toContain('Outside checkout attachment: visit.pdf');
 expect(row.notes).toContain('Outside checkout location: Client office, Phnom Penh');
 expect(row.clock_in.toISOString()).toBe('1970-01-01T08:00:00.000Z');
 expect(row.clock_in_latitude).toBe(11.56);
 expect(store.tables.working_outside).toHaveLength(0);
});
test('outside checkout context exposes only the signed-in employee current day and disables completed or missing attendance', async () => {
 const context=()=>request(app).get('/api/attendance/outside-check-out/context').auth(token,{type:'bearer'});
 attendance(randomUUID());
 let result=await context().expect(200);expect(result.body.data.canCheckOut).toBe(false);expect(result.body.data.clockIn).toBeNull();
 const row=attendance();result=await context().expect(200);
 expect(result.body.data).toMatchObject({clockIn:'08:00',clockOut:null,canCheckOut:true});
 expect(typeof result.body.data.earlyReasonRequired).toBe('boolean');
 await post().expect(200);result=await context().expect(200);expect(result.body.data.canCheckOut).toBe(false);
 expect(result.body.data.clockOut).toBeTruthy();
 expect(row.current_status).toBe('checked_out');
});
