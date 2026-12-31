import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request, Response } from 'express';
import { AdminRolesController } from '../controllers/admin-roles.controller.js';
import type { AdminRolesService } from '../services/admin-roles.service.js';

async function save(action: 'createRole' | 'updateRole', body: Record<string, unknown>) {
  const saved: Record<string, unknown>[] = [];
  const service = {
    callerRole: async () => ({ id: 1, name: 'Super Admin', is_admin: true, branch_id: null, allowed_modules: ['*'] }),
    createRole: async (data: Record<string, unknown>) => (saved.push(data), data),
    updateRole: async (_id: number, data: Record<string, unknown>) => (saved.push(data), data),
  } as unknown as AdminRolesService;
  const response = { status: () => response, json: () => response } as unknown as Response;
  let failure: Error | undefined;
  const request = { user: { id: 'admin' }, params: { id: '2' }, body } as unknown as Request;
  await new AdminRolesController(service)[action](request, response, (error?: unknown) => { failure = error as Error; });
  return { saved, failure };
}

for (const action of ['createRole', 'updateRole'] as const) {
  test(`${action} rejects a cleared or unknown category`, async () => {
    for (const category of [null, '', 'owner']) {
      const { saved, failure } = await save(action, { name: 'Lead', category });
      assert.match(failure?.message ?? '', /Role category/);
      assert.equal(saved.length, 0);
    }
  });

  test(`${action} accepts a known category or none`, async () => {
    const known = await save(action, { name: 'Lead', category: 'line_manager' });
    assert.equal(known.failure, undefined);
    assert.equal(known.saved[0].category, 'line_manager');

    const omitted = await save(action, { name: 'Lead' });
    assert.equal(omitted.failure, undefined);
    assert.equal('category' in omitted.saved[0], false);
  });
}
