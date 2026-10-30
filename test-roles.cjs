const { PrismaClient } = require('./server/node_modules/@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const roles = await prisma.app_roles.findMany({
    select: { id: true, name: true, category: true, allowed_modules: true }
  });
  console.log(JSON.stringify(roles, null, 2));
}
main().catch(console.error).finally(() => prisma.$disconnect());
