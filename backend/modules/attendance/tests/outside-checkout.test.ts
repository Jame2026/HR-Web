import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../../../config/database.js';
import { outsideCheckOut, outsideCheckoutContext } from '../services/self-attendance.service.js';

test('direct outside checkout preserves the office punch, deducts break once and enforces early reasons',async()=>{
 const restores:(()=>void)[]=[];
 const stub=(object:any,key:string,value:any)=>{const old=object[key];object[key]=value;restores.push(()=>{object[key]=old;});};
 const at=(time:string)=>new Date(`2026-11-26T${time}:00+07:00`);
 stub(prisma.system_settings,'findMany',async()=>[{key:'timezone',value:'Asia/Phnom_Penh'}]);
 stub(prisma.system_settings,'findUnique',async()=>null);
 stub(prisma.employees,'findFirst',async()=>({id:'employee',default_work_location_id:null,branches:null,work_locations:null}));
 stub(prisma.shift_assignments,'findFirst',async()=>null);
 stub(prisma.shifts,'findMany',async()=>[]);stub(prisma.schedule_templates,'findMany',async()=>[]);stub(prisma.tasks,'findMany',async()=>[]);
 const office=()=>({id:'attendance',clock_in:new Date('1970-01-01T08:00:00Z'),clock_out:null,status:'ontime',late_minutes:0,clock_in_latitude:11.56,notes:'Office arrival'});
 let row:any=office();
 stub(prisma.attendance_records,'findFirst',async()=>row);
 stub(prisma.working_outside,'findFirst',async()=>null);
 stub(prisma,'$transaction',async(run:any)=>run({$executeRaw:async()=>0,working_outside:{findFirst:async()=>null},attendance_records:{findFirst:async()=>row,update:async({data}:any)=>(row={...row,...data})}}));
 const input={latitude:11.55,longitude:104.92,accuracy:5,attachment:{name:'visit.pdf',url:'https://files.example.com/visit.pdf'},reason:'Client visit'};
 try{
  const initial=await outsideCheckoutContext('employee');
  assert.equal(initial.canCheckOut,true);assert.equal(initial.clockIn,'08:00');assert.equal(initial.clockOut,null);
  const {attachment,...missingEvidence}=input;
  await assert.rejects(outsideCheckOut('employee',missingEvidence as any,at('17:00')));
  await assert.rejects(outsideCheckOut('employee',{...input,attachment:{name:'bad',url:'javascript:alert(1)'}},at('17:00')));
  assert.equal(row.clock_out,null);
  await outsideCheckOut('employee',input,at('17:00'));
  assert.equal(row.clock_in.toISOString(),'1970-01-01T08:00:00.000Z');assert.equal(row.clock_in_latitude,11.56);
  assert.equal(row.hours_worked,8);assert.equal(row.late_minutes,0);assert.equal(row.status,'ontime');assert.equal(row.current_status,'checked_out');
  assert.match(row.notes,/\[Checkout location\] Outside/);assert.match(row.notes,/Client visit/);assert.match(row.notes,/Outside checkout evidence: https:\/\/files.example.com\/visit.pdf/);
  assert.equal((await outsideCheckoutContext('employee')).canCheckOut,false);
  await assert.rejects(outsideCheckOut('employee',input,at('17:30')),/already checked out/);
  row=office();
  await assert.rejects(outsideCheckOut('employee',input,at('14:00')),/early checkout reason/);
  assert.equal(row.clock_out,null);
  await outsideCheckOut('employee',{...input,earlyReason:'Appointment'},at('14:00'));
  assert.equal(row.hours_worked,5);assert.equal(row.early_leave_minutes,180);assert.equal(row.early_checkout_reason,'Appointment');
  row=office();
  stub(prisma.tasks,'findMany',async()=>[{id:'outside-task',work_status:'checked_in',due_date:null,created_at:null,work_checked_in_at:null}]);
  const blocked=await outsideCheckoutContext('employee');
  assert.equal(blocked.canCheckOut,false);assert.match(blocked.blockedReason || '',/Task Management/);
  stub(prisma.tasks,'findMany',async()=>[]);
  row={...office(),clock_in:null};
  await assert.rejects(outsideCheckOut('employee',input,at('17:00')),/without checking in/);
  assert.equal((await outsideCheckoutContext('employee')).canCheckOut,false);
 }finally{restores.reverse().forEach(fn=>fn());await prisma.$disconnect();}
});
