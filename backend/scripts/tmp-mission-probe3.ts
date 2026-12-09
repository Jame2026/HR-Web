import { prisma } from '../config/database.js';

const J = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? String(x) : x), 2);

async function main() {
  const rows = await prisma.missions.findMany({
    where: { deleted_at: null },
    orderBy: { created_at: 'desc' },
    select: { id: true, title: true, employee_id: true, assigned_by: true, branch_id: true, created_by: true },
  });
  console.log('missions:', J(rows));

  const empIds = [...new Set(rows.flatMap((r) => [r.employee_id, r.assigned_by, r.created_by]).filter(Boolean))] as string[];
  const emps = await prisma.employees.findMany({
    where: { id: { in: empIds } },
    select: { id: true, first_name: true, last_name: true, employee_code: true, branch_id: true },
  });
  console.log('employees:', J(emps));

  const assignees = await prisma.user_role_assignments.findMany({
    where: { deleted_at: null },
    select: { id: true, user_id: true, email: true, role_id: true, updated_at: true },
    take: 40,
  });
  console.log('assignments:', J(assignees));

  const roleIds = [...new Set(assignees.map((a) => a.role_id).filter((id): id is bigint => id !== null))];
  const roles = await prisma.app_roles.findMany({
    where: { id: { in: roleIds } },
    select: { id: true, name: true, branch_id: true, is_admin: true, allowed_modules: true },
  });
  console.log('roles:', J(roles));

  await prisma.$disconnect();
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
