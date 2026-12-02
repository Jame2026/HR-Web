import { prisma } from '../config/database.js';
import { resolveModuleAccess } from '../services/module-access-policy.js';

const J = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? String(x) : x), 2);

async function main() {
  const emp = await prisma.employees.findFirst({
    where: { id: '7a8f0203-9258-4033-8a17-8e3bfca59fd5' },
    select: { id: true, email: true, phone: true, branch_id: true, role: true },
  });
  console.log('employee:', J(emp));

  const assignment = await prisma.user_role_assignments.findFirst({
    where: {
      deleted_at: null,
      OR: [
        ...(emp?.email ? [{ email: { equals: emp.email, mode: 'insensitive' as const } }] : []),
        { email: { equals: 'none@example.com', mode: 'insensitive' as const } },
      ],
    },
    select: { id: true, email: true, role_id: true, app_roles: { select: { id: true, name: true, branch_id: true, is_admin: true, allowed_modules: true } } },
    orderBy: { updated_at: 'desc' },
  });
  console.log('assignment:', J(assignment));

  const access = resolveModuleAccess(assignment?.app_roles as any, 'missions', { employeeId: emp?.id, branchId: emp?.branch_id });
  console.log('access:', J(access));

  let scope: Record<string, unknown>;
  if (access.global) scope = {};
  else if (access.hasModule && !access.branchId) scope = {};
  else if (access.hasModule && access.branchId) scope = access.employeeId ? { OR: [{ branch_id: access.branchId }, { id: access.employeeId }] } : { branch_id: access.branchId };
  else scope = { id: access.employeeId || '00000000-0000-0000-0000-000000000000' };
  console.log('scope:', J(scope));

  const rows = await prisma.missions.findMany({
    where: { deleted_at: null, employees_missions_employee_idToemployees: scope as any },
    orderBy: { created_at: 'desc' },
    take: 500,
    select: { id: true, title: true, from_date: true, status: true, employee_id: true, branch_id: true },
  });
  console.log('list count:', rows.length, J(rows));

  await prisma.$disconnect();
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
