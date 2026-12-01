import { prisma } from '../config/database.js';

async function main() {
  const emp = await prisma.employees.findFirst({
    where: { id: '7a8f0203-9258-4033-8a17-8e3bfca59fd5' },
    select: { id: true, first_name: true, last_name: true, employee_code: true, branch_id: true, deleted_at: true, status: true },
  });
  console.log('employee:', emp);

  const others = await prisma.employees.findMany({
    where: { id: { in: ['2c842d77-e271-47cd-966b-846d766e4cf3'] } },
    select: { id: true, first_name: true, last_name: true, branch_id: true },
  });
  console.log('other employees:', others);

  const roles = await prisma.app_roles.findMany({
    select: { id: true, name: true, branch_id: true, is_admin: true, allowed_modules: true },
    take: 30,
  });
  console.log('roles:', ((_r) => JSON.stringify(_r, (_k, v) => typeof v === "bigint" ? String(v) : v, 2))(roles));

  const assignments = await prisma.user_role_assignments.findMany({
    where: { deleted_at: null },
    select: { user_id: true, email: true, role_id: true, updated_at: true },
    take: 30,
  });
  console.log('assignments:', JSON.stringify(assignments, null, 2));

  await prisma.$disconnect();
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
