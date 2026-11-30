import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../../../config/database.js';
import { syncSplitDayAttendance } from '../services/split-day-attendance.service.js';
import { CheckOutSchema } from '../validators/working-outside.validator.js';

const at = (time: string) => new Date(`2026-11-26T${time}+07:00`);
const gps = { latitude: 11.55, longitude: 104.92, accuracy_m: 5 };
const session = { id: 'outside-1', work_checked_in_at: at('13:00:00'), work_lat:11.54,work_lng:104.90,work_accuracy_m:9 };

test('split-day attendance keeps office arrival and counts the whole day once', async () => {
  const restores: (() => void)[] = [];
  const stub = (object: any, key: string, value: any) => {
    const original = object[key]; object[key] = value; restores.push(() => { object[key] = original; });
  };
  stub(prisma.system_settings, 'findMany', async () => [{key:'timezone',value:'Asia/Phnom_Penh'}]);
  stub(prisma.system_settings, 'findUnique', async () => null);
  stub(prisma.employees, 'findFirst', async () => ({ id:'employee', default_work_location_id:null, branches:null, work_locations:null }));
  stub(prisma.shift_assignments, 'findFirst', async () => null);
  stub(prisma.shifts, 'findMany', async () => []);
  stub(prisma.schedule_templates, 'findMany', async () => []);
  let row: any;
  let writes = 0;
  const office = () => ({id:'attendance',employee_id:'employee',clock_in:new Date('1970-01-01T08:00:00Z'),clock_out:null,
    clock_in_latitude:11.56,clock_in_longitude:104.91,late_minutes:0,status:'ontime',notes:null});
  const tx: any = {
    $executeRaw: async () => 0,
    attendance_records: {
      findFirst: async () => row,
      update: async ({data}: any) => {writes++; row={...row,...data};return row;},
      upsert: async ({create}: any) => {writes++;row={id:'attendance',...create};return row;},
    },
  };
  const run = (mode: 'check_in'|'check_out', time: string, extra = {}, target = session) =>
    syncSplitDayAttendance(tx,'employee',mode,{...gps,...extra},target,at(time));
  try {
    row = office();
    await run('check_in','13:00:00');
    assert.equal(row.clock_in.toISOString().slice(11,19),'08:00:00');
    assert.equal(row.clock_in_latitude,11.56);
    assert.equal(row.late_minutes,0);
    assert.equal(row.clock_out,null);
    assert.equal(row.current_status,'outside_work');
    assert.match(row.notes,/Office \+ Outside/);
    await run('check_out','17:00:00',{finish_day:true});
    assert.equal(row.clock_out.toISOString().slice(11,19),'17:00:00');
    assert.equal(row.hours_worked,8);
    assert.match(row.notes,/\[Checkout location\] Outside/);
    assert.equal(row.current_status,'checked_out');
    assert.equal(row.clock_out_latitude,gps.latitude);
    const savedWrites = writes;
    await assert.rejects(run('check_in','17:30:00'),/already checked out/);
    assert.equal(writes,savedWrites);

    row = office();
    await run('check_in','10:00:00');
    await run('check_out','11:00:00',{finish_day:false});
    assert.equal(row.clock_out,null);
    assert.equal(row.current_status,'working');
    assert.doesNotMatch(row.notes,/\[Checkout location\] Outside/);
    assert.equal(row.hours_worked,undefined);
    assert.equal(row.early_leave_minutes,undefined);
    assert.equal(row.clock_in.toISOString().slice(11,19),'08:00:00');

    row = null;
    await run('check_in','08:00:00');
    assert.match(row.notes,/\[Work location\] Outside/);
    await run('check_out','17:00:00',{finish_day:true}, {...session,work_checked_in_at:at('08:00:00')});
    assert.equal(row.hours_worked,8);

    row = office();
    await assert.rejects(run('check_out','14:00:00',{finish_day:true}),/early checkout reason/);
    assert.equal(row.clock_out,null);
    await run('check_out','14:00:00',{finish_day:true,early_reason:'Appointment'});
    assert.equal(row.early_checkout_reason,'Appointment');
    assert.equal(row.early_leave_minutes,180);
    assert.equal(row.hours_worked,5);

    row = office();
    await assert.rejects(run('check_out','17:00:00',{finish_day:true}, {...session,work_checked_in_at:new Date('2026-11-25T13:00:00+07:00')}),/another day/);
    row = null;
    await run('check_out','17:00:00',{finish_day:true});
    assert.equal(row.clock_in.toISOString().slice(11,19),'13:00:00');
    assert.equal(row.hours_worked,4);
    assert.equal(row.clock_in_latitude,session.work_lat);
    assert.equal(row.clock_in_accuracy_m,9);
    assert.equal(row.clock_out_latitude,gps.latitude);
    const completed = row;
    await run('check_out','17:30:00',{finish_day:false});
    assert.equal(row,completed);
    row = null;
    await run('check_out','17:00:00',{finish_day:false}, {...session,work_checked_in_at:new Date('2026-11-25T13:00:00+07:00')});
    assert.equal(row,null);
  } finally {
    restores.reverse().forEach(restore => restore());
    await prisma.$disconnect();
  }
});

test('outside checkout accepts the day-end choice and early reason as strict fields', () => {
  for (const finish_day of [true,false]) {
    assert.equal(CheckOutSchema.safeParse({employee_code:'EMP001',...gps,finish_day,early_reason:'Appointment'}).success,true);
  }
  assert.equal(CheckOutSchema.safeParse({employee_code:'EMP001',...gps,finish_day:'false'}).success,false);
});
