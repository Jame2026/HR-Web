import assert from 'node:assert/strict';
import test from 'node:test';
import { canAccessRecord, resolveModuleAccess } from '../../services/module-access-policy.js';

const BRANCH = 'b1';
const role = (overrides: Partial<{ branch_id: string | null; is_admin: boolean; allowed_modules: string[] }> = {}) =>
  ({ branch_id: null, is_admin: false, allowed_modules: [], ...overrides });

test('global admin reaches every record', () => {
  const access = resolveModuleAccess(role({ is_admin: true }), 'payroll', {});
  assert.equal(access.global, true);
  assert.equal(canAccessRecord(access, { branchId: 'other' }), true);
});

test('branch admin is limited to its branch', () => {
  const access = resolveModuleAccess(role({ is_admin: true, branch_id: BRANCH }), 'payroll', {});
  assert.equal(access.global, false);
  assert.equal(access.hasModule, true);
  assert.equal(canAccessRecord(access, { branchId: BRANCH }), true);
  assert.equal(canAccessRecord(access, { branchId: 'other' }), false);
  assert.equal(canAccessRecord(access, { branchId: null }), false);
});

test('module role without a branch sees all branches; with a branch only its own', () => {
  const companyWide = resolveModuleAccess(role({ allowed_modules: ['hire'] }), 'hire', {});
  assert.equal(canAccessRecord(companyWide, { branchId: 'any' }), true);
  const branchBound = resolveModuleAccess(role({ allowed_modules: ['hire'] }), 'hire', { branchId: BRANCH });
  assert.equal(canAccessRecord(branchBound, { branchId: 'other' }), false);
});

test('users without the module reach only their own records', () => {
  const access = resolveModuleAccess(role({ allowed_modules: ['dashboard'] }), 'payroll', { employeeId: 'e1' });
  assert.equal(access.hasModule, false);
  assert.equal(canAccessRecord(access, { employeeId: 'e1', branchId: 'x' }), true);
  assert.equal(canAccessRecord(access, { employeeId: 'e2', branchId: 'x' }), false);
  assert.equal(canAccessRecord(access, { employeeId: 'e1' }, { allowOwn: false }), false);
});

test('missing role grants nothing beyond own records', () => {
  const access = resolveModuleAccess(null, 'employees', { employeeId: 'e1' });
  assert.equal(access.global, false);
  assert.equal(access.hasModule, false);
  assert.equal(canAccessRecord(access, { employeeId: 'e2' }), false);
});
