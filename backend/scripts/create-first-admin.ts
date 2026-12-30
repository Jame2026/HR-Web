/**
 * New installation only. Set FIRST_ADMIN_EMAIL, FIRST_ADMIN_PASSWORD and FIRST_ADMIN_NAME, then run:
 *   npm run create:first-admin
 */
import { prisma } from '../config/database.js';
import { createFirstAdmin } from '../modules/auth/services/first-admin.js';

try {
  const { email } = await createFirstAdmin(prisma, {
    email: process.env.FIRST_ADMIN_EMAIL ?? '',
    password: process.env.FIRST_ADMIN_PASSWORD ?? '',
    displayName: process.env.FIRST_ADMIN_NAME ?? '',
  });
  console.log(`First administrator created: ${email}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
