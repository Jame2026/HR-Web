import { prisma } from '../config/database.js';

async function main() {
  // Pick a real user and employee from the DB to test with.
  const user = await prisma.users.findFirst({ select: { id: true, email: true } });
  if (!user) {
    console.log('No user found');
    return;
  }
  console.log('Testing with user:', user.email);

  const employee = await prisma.employees.findFirst({ where: { email: { not: null } }, select: { id: true, email: true } });
  console.log('Testing with employee:', employee?.email);

  // Test the /notifications list query
  try {
    const rows = await prisma.notifications.findMany({
      where: {
        is_read: false,
        OR: [
          { recipient_user_id: null, branch_id: null },
          { recipient_user_id: user.id },
        ],
      },
      orderBy: { created_at: 'desc' },
      take: 40,
    });
    console.log('Notifications query OK:', rows.length, 'rows');
  } catch (err) {
    console.error('Notifications query FAILED:', err);
  }

  // Test the /attendance/my-records query
  if (employee) {
    try {
      const rows = await prisma.attendance_records.findMany({
        where: { employee_id: employee.id },
        orderBy: { date: 'desc' },
        take: 10,
      });
      console.log('Attendance my-records query OK:', rows.length, 'rows');
    } catch (err) {
      console.error('Attendance my-records query FAILED:', err);
    }
  }

  // Test the shell bootstrap employee directory query
  try {
    const DIRECTORY_SELECT = {
      id: true,
      employee_code: true,
      full_name: true,
      display_name: true,
      department: true,
      avatar_url: true,
      status: true,
      updated_at: true,
      deleted_at: true,
    } as const;
    const rows = await prisma.employees.findMany({ select: DIRECTORY_SELECT, take: 5 });
    console.log('Shell employee directory query OK:', rows.length, 'rows');
  } catch (err) {
    console.error('Shell employee directory query FAILED:', err);
  }
}

main().finally(() => prisma.$disconnect());
