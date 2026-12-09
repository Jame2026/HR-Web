import { Prisma } from '@prisma/client';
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
      // Quote the identifier server-side instead of interpolating it into SQL.
      const result = await prisma.$queryRaw<{ count: bigint }[]>`
        SELECT COUNT(*) as count FROM ${Prisma.raw(`"${table}"`)}
      `;
      console.log(`${table}: ${result[0].count}`);
    } catch (err) {
      console.error(`${table}: FAILED`, err);
    }
  }
}

main().finally(() => prisma.$disconnect());
