import { prisma } from '../config/database.js';

async function main() {
  const total = await prisma.missions.count();
  const active = await prisma.missions.count({ where: { deleted_at: null } });
  console.log('missions total:', total, 'active:', active);

  const rows = await prisma.missions.findMany({
    where: { deleted_at: null },
    orderBy: { created_at: 'desc' },
    take: 15,
    select: {
      id: true,
      title: true,
      mission_type: true,
      status: true,
      from_date: true,
      to_date: true,
      created_at: true,
      branch_id: true,
      employee_id: true,
    },
  });
  console.log(JSON.stringify(rows, null, 2));

  const byType = await prisma.missions.groupBy({ by: ['mission_type'], where: { deleted_at: null }, _count: { _all: true } });
  console.log('types:', JSON.stringify(byType));

  await prisma.$disconnect();
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
