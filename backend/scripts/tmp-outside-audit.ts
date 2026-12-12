import { prisma } from '../config/database.js';

async function main() {
  const stale = await prisma.working_outside.findMany({
    where: { deleted_at: null, work_status: 'checked_in' },
    select: { id: true, employee_id: true, work_date: true, work_checked_in_at: true, created_at: true },
    orderBy: { created_at: 'asc' },
    take: 50,
  });
  console.log('checked_in sessions:', stale.length);
  for (const row of stale) {
    console.log(row.id, 'work_date=', row.work_date?.toISOString().slice(0, 10), 'in=', row.work_checked_in_at?.toISOString(), 'created=', row.created_at?.toISOString().slice(0, 10));
  }

  const openPunches = await prisma.attendance_records.findMany({
    where: { deleted_at: null, clock_in: { not: null }, clock_out: null },
    select: { id: true, employee_id: true, date: true, notes: true },
    orderBy: { date: 'asc' },
    take: 20,
  });
  console.log('\nopen attendance rows:', openPunches.length);
  for (const row of openPunches) {
    console.log(row.id, 'date=', row.date?.toISOString().slice(0, 10), 'notes=', JSON.stringify((row.notes ?? '').slice(0, 80)));
  }

  const today = await prisma.attendance_records.findMany({
    where: { deleted_at: null, clock_in: null, clock_out: { not: null } },
    select: { id: true, employee_id: true, date: true, notes: true },
    orderBy: { date: 'desc' },
    take: 10,
  });
  console.log('\ncheckout-only rows (no clock_in):', today.length);
  for (const row of today) {
    console.log(row.id, 'date=', row.date?.toISOString().slice(0, 10), 'notes=', JSON.stringify((row.notes ?? '').slice(0, 120)));
  }
}

main().finally(() => prisma.$disconnect());
