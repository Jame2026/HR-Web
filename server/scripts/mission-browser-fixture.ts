import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { prisma } from '../config/database.js';
import { tokenService } from '../modules/auth/services/token.service.js';

const fixturePath = path.resolve('..', 'test-results', 'mission-browser-fixture.json');

async function setup() {
  const assignment = await prisma.user_role_assignments.findFirst({
    where: { deleted_at: null, app_roles: { is_admin: true } }, include: { app_roles: true },
  });
  if (!assignment?.user_id) throw new Error('Mission browser verification requires an active administrator assignment');
  const branch = await prisma.branches.findFirst({ where: { deleted_at: null, status: 'active' }, select: { id: true } });
  if (!branch) throw new Error('Mission browser verification requires an active branch');
  const suffix = randomUUID();
  const fixture: Record<string, unknown> = { branchId: branch.id, prefix: `Mission browser ${suffix}`, employeeName: `E2E Mission ${suffix}` };
  const save = async () => {
    await fs.mkdir(path.dirname(fixturePath), { recursive: true });
    await fs.writeFile(fixturePath, JSON.stringify(fixture), { mode: 0o600 });
  };
  await save();
  const session = await tokenService.createSession({ id: assignment.user_id, email: assignment.email ?? undefined }, 'Mission browser verification', '127.0.0.1');
  Object.assign(fixture, session);
  await save();
  const employee = await prisma.employees.create({
    data: {
      first_name: 'E2E', last_name: `Mission ${suffix}`, display_name: String(fixture.employeeName),
      email: `mission_${suffix}@example.test`, branch_id: branch.id, status: 'active', department: 'E2E',
    }, select: { id: true },
  });
  fixture.employeeId = employee.id;
  await save();
  console.log('Temporary mission browser fixture created');
}

async function cleanup() {
  let fixture: { employeeId?: string; sessionId?: string };
  try { fixture = JSON.parse(await fs.readFile(fixturePath, 'utf8')); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return; throw error; }
  if (fixture.employeeId) {
    const missions = await prisma.missions.findMany({ where: { employee_id: fixture.employeeId }, select: { id: true } });
    if (missions.length) {
      await prisma.system_settings.deleteMany({ where: { key: { in: missions.map(({ id }) => `mission_comments:${id}`) } } });
      await prisma.audit_logs.deleteMany({ where: { entity_id: { in: missions.map(({ id }) => id) } } });
      await prisma.missions.deleteMany({ where: { employee_id: fixture.employeeId } });
    }
    await prisma.employees.deleteMany({ where: { id: fixture.employeeId } });
  }
  if (fixture.sessionId) await prisma.user_sessions.deleteMany({ where: { id: fixture.sessionId } });
  await fs.rm(fixturePath, { force: true });
  console.log('Temporary mission browser records and session cleaned up');
}

try {
  if (process.argv[2] === 'setup') { try { await setup(); } catch (error) { await cleanup(); throw error; } }
  else if (process.argv[2] === 'cleanup') await cleanup();
  else throw new Error('Expected setup or cleanup');
} finally { await prisma.$disconnect(); }
