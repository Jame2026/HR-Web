import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveModuleAccess } from '../../services/module-access-policy.js';

const officeUser = { employeeId: 'emp-1', branchId: 'branch-a' };
const role = (allowed_modules: string[]) => ({ branch_id: null, is_admin: false, allowed_modules });

test('a bare module key grants the module', () => {
  const access = resolveModuleAccess(role(['payroll']), 'payroll', officeUser);
  assert.equal(access.hasModule, true);
});

test('a narrow "module:Action" grant still grants the module', () => {
  // The permissions matrix saves partially ticked modules as "payroll:View Payroll".
  const access = resolveModuleAccess(role(['payroll:View Payroll']), 'payroll', officeUser);
  assert.equal(access.hasModule, true);
});

test('an action grant does not leak into other modules', () => {
  const access = resolveModuleAccess(role(['payroll:View Payroll']), 'leave', officeUser);
  assert.equal(access.hasModule, false);
});

test('a prefix that merely resembles a module does not grant it', () => {
  // "payroll:View" must not match the module "pay" or the module "payroll-approval".
  assert.equal(resolveModuleAccess(role(['payroll:View Payroll']), 'pay', officeUser).hasModule, false);
  assert.equal(
    resolveModuleAccess(role(['payroll:View Payroll']), 'payroll-approval', officeUser).hasModule,
    false,
  );
});

test('terminal sub-modules still accept either grant form', () => {
  assert.equal(resolveModuleAccess(role(['terminal']), 'terminal-devices', officeUser).hasModule, true);
  assert.equal(resolveModuleAccess(role(['terminal:View Devices']), 'terminal-devices', officeUser).hasModule, true);
  assert.equal(resolveModuleAccess(role(['terminal-devices']), 'terminal', officeUser).hasModule, true);
});

test('the wildcard and is_admin still grant everything', () => {
  assert.equal(resolveModuleAccess(role(['*']), 'anything', officeUser).hasModule, true);
  const admin = { branch_id: null, is_admin: true, allowed_modules: [] };
  assert.equal(resolveModuleAccess(admin, 'anything', officeUser).hasModule, true);
});

test('no role or no grant still denies', () => {
  assert.equal(resolveModuleAccess(null, 'payroll', officeUser).hasModule, false);
  assert.equal(resolveModuleAccess(role([]), 'payroll', officeUser).hasModule, false);
});
