import { prisma } from '../config/database.js';

async function main() {
  const roles = await prisma.app_roles.findMany({
    select: { id: true, name: true, is_admin: true, branch_id: true, allowed_modules: true },
    orderBy: { id: 'asc' },
  });
  console.log('ROLES', roles.length);
  for (const r of roles) {
    console.log(JSON.stringify({
      id: Number(r.id),
      name: r.name,
      is_admin: r.is_admin,
      branch_id: r.branch_id,
      star: (r.allowed_modules || []).includes('*'),
      settings: (r.allowed_modules || []).includes('settings'),
      admin: (r.allowed_modules || []).includes('admin'),
    }));
  }
  const grouped = await prisma.user_role_assignments.groupBy({
    by: ['role_id'],
    where: { deleted_at: null },
    _count: { _all: true },
  });
  console.log('ASSIGNMENT COUNTS BY ROLE');
  for (const g of grouped) {
    const role = roles.find((r) => r.id === g.role_id);
    console.log(JSON.stringify({ role_id: g.role_id != null ? Number(g.role_id) : null, role: role?.name ?? null, count: g._count._all }));
  }
  console.log('ASSIGNMENTS WITH NULL ROLE', await prisma.user_role_assignments.count({ where: { deleted_at: null, role_id: null } }));
  console.log('USERS TOTAL', await prisma.users.count({ where: { deleted_at: null } }));
  await prisma.$disconnect();
}
main().catch(async (e) => { console.error(e); await prisma.$disconnect().catch(() => {}); process.exit(1); });