import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { prisma } from '../config/database.js';
import { tokenService } from '../modules/auth/services/token.service.js';

const fixturePath = path.resolve(process.cwd(), '..', 'test-results', 'browser-e2e-session.json');

async function setup() {
  const assignment = await prisma.user_role_assignments.findFirst({
    where: { deleted_at: null, app_roles: { is_admin: true } },
    include: { app_roles: true },
  });
  if (!assignment?.user_id) throw new Error('Database-backed browser E2E requires an active admin role assignment.');

  const session = await tokenService.createSession(
    { id: assignment.user_id, email: assignment.email ?? undefined },
    'Playwright-Database-E2E',
    '127.0.0.1',
  );
  const branchId = assignment.app_roles?.branch_id
    ?? (await prisma.branches.findFirst({ where: { deleted_at: null }, select: { id: true } }))?.id
    ?? null;
  const fixture = {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    expiresAt: session.expiresAt,
    sessionId: session.sessionId,
    userId: assignment.user_id,
    email: assignment.email ?? '',
    branchId,
    announcementTitle: `E2E DB ${randomUUID()}`,
  };

  await fs.mkdir(path.dirname(fixturePath), { recursive: true });
  await fs.writeFile(fixturePath, JSON.stringify(fixture), { encoding: 'utf8', mode: 0o600 });
}

async function cleanup() {
  try {
    const fixture = JSON.parse(await fs.readFile(fixturePath, 'utf8')) as {
      sessionId?: string;
      announcementTitle?: string;
    };
    if (fixture.announcementTitle) {
      await prisma.announcements.updateMany({
        where: { title: fixture.announcementTitle, deleted_at: null },
        data: { deleted_at: new Date(), deleted_by: 'Playwright database E2E cleanup' },
      });
    }
    if (fixture.sessionId) {
      await prisma.user_sessions.deleteMany({ where: { id: fixture.sessionId } });
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  } finally {
    await fs.rm(fixturePath, { force: true });
  }
}

try {
  if (process.argv[2] === 'setup') await setup();
  else if (process.argv[2] === 'cleanup') await cleanup();
  else throw new Error('Expected setup or cleanup argument.');
} finally {
  await prisma.$disconnect();
}
