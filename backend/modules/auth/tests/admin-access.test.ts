import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request, Response, NextFunction } from 'express';
import { AdminRolesController } from '../controllers/admin-roles.controller.js';
import type { AdminRolesService } from '../services/admin-roles.service.js';
import type { GrantRole } from '../policies/role-grant-policy.js';
import { AppError } from '../../../utils/http-error.js';

const staff: GrantRole = { name: 'Staff', branch_id: 'branch-a', is_admin: false, allowed_modules: ['dashboard'] };
const branch: GrantRole = { name: 'Branch Admin', branch_id: 'branch-a', is_admin: true, allowed_modules: ['employees'] };
const global: GrantRole = { name: 'Global Admin', branch_id: null, is_admin: true, allowed_modules: ['*'] };

function harness(role: GrantRole) {
  let reads = 0;
  const service = {
    callerRole: async () => role,
    listRoles: async () => { reads++; return []; },
    listAssignments: async () => { reads++; return []; },
    listPasswordResetRequests: async () => { reads++; return []; },
  } as unknown as AdminRolesService;
  const controller = new AdminRolesController(service);
  const request = { user: { id: 'test-caller' }, params: { id: '1' }, body: {} } as unknown as Request;
  const response = { status: () => response, json: () => response } as unknown as Response;
  async function invoke(name: 'listRoles' | 'listAssignments' | 'listPasswordResetRequests' | 'createRole' | 'updateRole' | 'deleteRole' | 'deletePasswordResetRequest') {
    let failure: unknown;
    await controller[name](request, response, ((error: unknown) => { failure = error; }) as NextFunction);
    return failure;
  }
  return { invoke, reads: () => reads };
}

test('staff cannot read or mutate role administration resources', async () => {
  const h = harness(staff);
  for (const name of ['listRoles', 'listAssignments', 'listPasswordResetRequests', 'createRole', 'updateRole', 'deleteRole', 'deletePasswordResetRequest'] as const) {
    const failure = await h.invoke(name);
    assert(failure instanceof AppError);
    assert.equal(failure.statusCode, 403);
  }
  assert.equal(h.reads(), 0);
});

test('branch administrators can read management resources but cannot mutate role definitions', async () => {
  const h = harness(branch);
  for (const name of ['listRoles', 'listAssignments', 'listPasswordResetRequests'] as const) assert.equal(await h.invoke(name), undefined);
  for (const name of ['createRole', 'updateRole', 'deleteRole'] as const) {
    const failure = await h.invoke(name);
    assert(failure instanceof AppError);
    assert.equal(failure.statusCode, 403);
  }
  assert.equal(h.reads(), 3);
});

test('global administrators can read role administration resources', async () => {
  const h = harness(global);
  for (const name of ['listRoles', 'listAssignments', 'listPasswordResetRequests'] as const) assert.equal(await h.invoke(name), undefined);
  assert.equal(h.reads(), 3);
});
