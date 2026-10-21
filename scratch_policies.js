const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const policies = await prisma.$queryRawUnsafe("SELECT policyname, roles, cmd, qual FROM pg_policies WHERE tablename = 'attendance_records';");
  console.log('Policies on attendance_records:', policies);
  await prisma.$disconnect();
}

check();
