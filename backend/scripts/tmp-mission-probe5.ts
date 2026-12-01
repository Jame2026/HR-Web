import { missionsService } from '../modules/missions/missions/services/missions.service.js';
import { prisma } from '../config/database.js';

const J = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? String(x) : x), 0);

async function run(label: string, user: any, query: any) {
  try {
    const rows = await missionsService.listMissions({ user } as any, query);
    console.log(label, 'count:', rows.length, J(rows.slice(0, 2)));
  } catch (e: any) {
    console.log(label, 'ERROR:', e?.message);
  }
}

async function main() {
  const emp = await prisma.employees.findFirst({
    where: { id: '7a8f0203-9258-4033-8a17-8e3bfca59fd5' },
    select: { id: true, email: true, branch_id: true },
  });
  const staffUser = { id: 'e48868b0-0000-0000-0000-000000000000', email: emp?.email, employeeId: emp?.id, branchId: emp?.branch_id };

  await run('staff-own', staffUser, { is_outside_work: 'any' });

  const adminRole = await prisma.app_roles.findFirst({ where: { is_admin: true }, select: { id: true, name: true, branch_id: true } });
  console.log('admin role:', J(adminRole));
  const adminAssignment = adminRole ? await prisma.user_role_assignments.findFirst({ where: { role_id: adminRole.id, deleted_at: null }, select: { id: true, user_id: true, email: true } }) : null;
  console.log('admin assignment:', J(adminAssignment));
  if (adminAssignment) {
    const adminEmp = await prisma.employees.findFirst({ where: { email: { equals: adminAssignment.email, mode: 'insensitive' } }, select: { id: true, branch_id: true } });
    console.log('admin emp:', J(adminEmp));
    await run('admin', { id: adminAssignment.user_id, email: adminAssignment.email, employeeId: adminEmp?.id, branchId: adminEmp?.branch_id }, { is_outside_work: 'any' });
  }

  await prisma.$disconnect();
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
