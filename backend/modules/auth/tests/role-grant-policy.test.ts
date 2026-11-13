import assert from 'node:assert/strict';
import test from 'node:test';
import { canGrantRole, canManageAssignment, isBranchAdmin, isGlobalAdmin } from '../policies/role-grant-policy.js';

const global = { branch_id: null, is_admin: true, allowed_modules: [] };
const star = { branch_id: null, is_admin: false, allowed_modules: ['*'] };
const branchAdmin = { name: 'Branch Admin', branch_id: 'b1', is_admin: false, allowed_modules: ['employees'] };
const branchStaffRole = { branch_id: 'b1', is_admin: false, allowed_modules: ['leave'] };
const otherBranchRole = { branch_id: 'b2', is_admin: false, allowed_modules: ['leave'] };
const companyRole = { branch_id: null, is_admin: false, allowed_modules: ['leave'] };
const branchAdminRole = { branch_id: 'b1', is_admin: true, allowed_modules: [] };
const staff = { name: 'Staff', branch_id: 'b1', is_admin: false, allowed_modules: ['dashboard'] };

test('global admins grant anything', () => {
  assert.equal(isGlobalAdmin(global), true);
  assert.equal(isGlobalAdmin(star), true);
  for (const role of [global, branchAdminRole, otherBranchRole, companyRole]) assert.equal(canGrantRole(global, role), true);
});

test('branch admins grant only non-admin roles of their own branch', () => {
  assert.equal(canGrantRole(branchAdmin, branchStaffRole), true);
  assert.equal(canGrantRole(branchAdmin, global), false);
  assert.equal(canGrantRole(branchAdmin, star), false);
  assert.equal(canGrantRole(branchAdmin, branchAdminRole), false);
  assert.equal(canGrantRole(branchAdmin, otherBranchRole), false);
  assert.equal(canGrantRole(branchAdmin, companyRole), false);
});

test('ordinary staff grant nothing', () => {
  assert.equal(canGrantRole(staff, branchStaffRole), false);
  assert.equal(canManageAssignment(staff, branchStaffRole, 'b1'), false);
});

test('branch administrator names retain their matching rules', () => {
  for (const name of ['Branch Admin', 'BU Operations Admin', 'BU CEO', 'BU\n Admin', 'BU\nOperations Admin']) {
    assert.equal(isBranchAdmin({ ...staff, name }), true, name);
  }
  for (const name of ['BU Operations\nAdmin', 'Staff', 'BU '.repeat(20000)]) {
    assert.equal(isBranchAdmin({ ...staff, name }), false);
  }
});

test('branch admins manage only own-branch people whose current role they could grant', () => {
  assert.equal(canManageAssignment(branchAdmin, branchStaffRole, 'b1'), true);
  assert.equal(canManageAssignment(branchAdmin, null, 'b1'), true);
  assert.equal(canManageAssignment(branchAdmin, branchStaffRole, 'b2'), false);
  assert.equal(canManageAssignment(branchAdmin, branchStaffRole, null), false);
  assert.equal(canManageAssignment(branchAdmin, global, 'b1'), false);
  assert.equal(canManageAssignment(global, global, null), true);
});
