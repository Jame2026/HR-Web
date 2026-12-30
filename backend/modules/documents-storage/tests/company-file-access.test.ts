import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request } from 'express';
import { resolveModuleAccess, canAccessRecord } from '../../../services/module-access-policy.js';

const OWN = '00000000-0000-4000-8000-00000000000a';
const OTHER = '00000000-0000-4000-8000-00000000000b';

let rows: Array<{ branch_id: string | null; visibility: string }> = [];
(globalThis as unknown as { prisma: unknown }).prisma = {
  user_role_assignments: { findFirst: async () => ({ app_roles: { branch_id: OWN, is_admin: false, allowed_modules: ['documents'] } }) },
  documents: { findMany: async () => rows },
};
const { canUseCompanyFile } = await import('../services/company-file-access.js');
const req = { user: { id: 'user-1' } } as unknown as Request;
const can = (action: 'read' | 'write', next: typeof rows, canManage = true) => {
  rows = next;
  return canUseCompanyFile(req, 'private/company/documents/a.pdf', action, canManage);
};

test('company documents follow their rows', async () => {
  const own = { branch_id: OWN, visibility: 'all' };
  const other = { branch_id: OTHER, visibility: 'all' };
  const group = { branch_id: null, visibility: 'all' };
  assert.equal(await can('write', [own]), true);
  assert.equal(await can('read', [other]), false);
  assert.equal(await can('read', [own, other]), false);
  assert.equal(await can('read', [group]), true);
  assert.equal(await can('write', [group]), false);
  assert.equal(await can('read', [{ ...own, visibility: 'hr_only' }], false), false);
});

test('a role without a company has no module access unless it is global', () => {
  const role = { branch_id: null, is_admin: false, allowed_modules: ['employees'] };
  const access = resolveModuleAccess(role, 'employees', { employeeId: 'emp-1' });
  assert.equal(access.hasModule, false);
  assert.equal(canAccessRecord(access, { branchId: OTHER }), false);
  assert.equal(resolveModuleAccess({ ...role, is_admin: true }, 'employees', {}).global, true);
  assert.equal(resolveModuleAccess(role, 'employees', { branchId: OWN }).hasModule, true);
});
