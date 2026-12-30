import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request, Response } from 'express';

const OWN = '00000000-0000-4000-8000-00000000000a';
const OTHER = '00000000-0000-4000-8000-00000000000b';

type Role = { branch_id: string | null; is_admin: boolean; allowed_modules: string[] };
let role: Role | null = null;
let queries: Record<string, { where: Record<string, unknown> }> = {};
const db = new Proxy({} as Record<string, unknown>, {
  get: (_target, model: string) => model === 'user_role_assignments'
    ? { findFirst: async () => (role ? { app_roles: role } : null) }
    : { findMany: async (args: { where: Record<string, unknown> }) => { queries[model] = args; return []; } },
});
(globalThis as unknown as { prisma: unknown }).prisma = db;
const { DashboardController } = await import('../controllers/dashboard.controller.js');
const { DashboardService } = await import('../services/dashboard.service.js');

async function request(assigned: Role | null, branchId: string) {
  role = assigned;
  const calls: string[] = [];
  const service = { getCompany: async (id: string) => { calls.push(id); return {}; } };
  const controller = new DashboardController(service as never);
  const result: { status?: number; calls: string[] } = { calls };
  const res = { status(code: number) { result.status = code; return this; }, json() { result.status ??= 200; return this; } };
  const req = { query: { branchId }, user: { id: 'user-1' } };
  await controller.company(req as unknown as Request, res as unknown as Response, (error?: unknown) => {
    result.status = (error as { status?: number; statusCode?: number }).statusCode ?? (error as { status?: number }).status;
  });
  return result;
}

const branchRole: Role = { branch_id: OWN, is_admin: false, allowed_modules: ['analytics'] };

test('a branch role with analytics access can read its own branch', async () => {
  assert.deepEqual(await request(branchRole, OWN), { status: 200, calls: [OWN] });
});

test('a branch role cannot read another branch, even as a branch admin', async () => {
  for (const assigned of [branchRole, { ...branchRole, is_admin: true }]) {
    assert.deepEqual(await request(assigned, OTHER), { status: 403, calls: [] });
  }
});

test('the dashboard module alone, or no role, is refused', async () => {
  for (const assigned of [{ ...branchRole, allowed_modules: ['dashboard', 'self-service'] }, null]) {
    assert.deepEqual(await request(assigned, OWN), { status: 403, calls: [] });
  }
});

test('a global admin can read any branch', async () => {
  const admin: Role = { branch_id: null, is_admin: true, allowed_modules: [] };
  for (const branchId of [OWN, OTHER]) {
    assert.deepEqual(await request(admin, branchId), { status: 200, calls: [branchId] });
  }
});

test('every company query is limited to the requested branch', async () => {
  queries = {};
  await new DashboardService().getCompany(OWN, new Date('2026-01-01'), new Date('2026-01-31'), 'user-1');
  const byEmployee = { employees: { branch_id: OWN } };
  const scopes: Record<string, Record<string, unknown>> = {
    branches: { id: OWN },
    employees: { branch_id: OWN },
    onboarding_requests: byEmployee,
    leave_requests: byEmployee,
    notifications: { AND: [{ OR: [{ branch_id: null }, { branch_id: OWN }] }] },
    job_postings: { branch_id: OWN },
    candidates: { job_postings: { branch_id: OWN } },
    announcements: { OR: [{ branch_id: OWN }, { branch_id: null }] },
    attendance_records: byEmployee,
    training_enrollments: byEmployee,
    disciplinary_records: byEmployee,
    offboarding_requests: byEmployee,
  };
  assert.deepEqual(Object.keys(queries).sort(), Object.keys(scopes).sort());
  for (const [model, scope] of Object.entries(scopes)) {
    for (const [key, value] of Object.entries(scope)) assert.deepEqual(queries[model].where[key], value, `${model}.${key}`);
  }
  assert.equal(queries.disciplinary_records.where.OR, undefined);
});
