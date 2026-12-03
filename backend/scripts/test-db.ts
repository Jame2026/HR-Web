import { prisma } from '../config/database.js';

async function main() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log('DB connection OK');
  } catch (err) {
    console.error('DB connection failed:', err);
    return;
  }

  const tables = ['notifications', 'announcements', 'employees', 'attendance_records', 'departments', 'branches', 'leave_types'];
  for (const table of tables) {
    try {
      const result = await prisma.$queryRawUnsafe(`SELECT COUNT(*) as count FROM "${table}"`);
      console.log(`${table}: ${(result as { count: bigint }[])[0].count}`);
    } catch (err) {
      console.error(`${table}: FAILED`, err);
    }
  }
}

main().finally(() => prisma.$disconnect());
