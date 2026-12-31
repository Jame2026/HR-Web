import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request, Response } from 'express';

const BRANCH = '00000000-0000-4000-8000-00000000000a';
let modules: string[] = [];
let viewsAllPay = true;
(globalThis as unknown as { prisma: unknown }).prisma = new Proxy({} as Record<string, unknown>, {
  get: (_target, model: string) => model === 'user_role_assignments'
    ? { findFirst: async () => ({ app_roles: { branch_id: BRANCH, is_admin: false, allowed_modules: modules, payroll_view_all_employees: viewsAllPay } }) }
    : { findMany: async () => [] },
});
const { analyticsController } = await import('../../analytics/controllers/analytics.controller.js');

async function status(handler: 'getPayrollReportRows' | 'getExpenseReportRows' | 'getCandidateReportRows', granted: string[]) {
  modules = granted;
  let result = 200;
  const req = { query: {}, user: { id: 'user-1' } } as unknown as Request;
  const res = { json: () => undefined } as unknown as Response;
  await analyticsController[handler](req, res, (error?: unknown) => {
    const failure = error as { status?: number; statusCode?: number };
    result = failure.statusCode ?? failure.status ?? 500;
  });
  return result;
}

test('sensitive report data is refused without the module behind the card', async () => {
  for (const [handler, module] of [
    ['getPayrollReportRows', 'payroll'], ['getExpenseReportRows', 'finance'], ['getCandidateReportRows', 'hire'],
  ] as const) {
    assert.equal(await status(handler, ['reports']), 403, `${handler} without ${module}`);
    assert.equal(await status(handler, ['reports', module]), 200, `${handler} with ${module}`);
    assert.equal(await status(handler, [module]), 403, `${handler} without reports`);
  }
});

test('the payroll report also needs the switch to view other people\'s pay', async () => {
  viewsAllPay = false;
  assert.equal(await status('getPayrollReportRows', ['reports', 'payroll']), 403);
  viewsAllPay = true;
});
