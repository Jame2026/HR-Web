import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canManageAccount, type GrantRole, type TargetAccount } from '../policies/role-grant-policy.js';

const role = (over: Partial<GrantRole>): GrantRole => ({ name: 'Staff', branch_id: 'bu-a', is_admin: false, allowed_modules: [], ...over });
const superAdmin = role({ name: 'Super Admin', branch_id: null, is_admin: true });
const buAdmin = role({ name: 'Branch Admin' });
const staff = role({});
const account = (over: Partial<TargetAccount>): TargetAccount => ({ currentRoles: [staff], employeeBranchIds: ['bu-a'], hasSignInAccount: true, ...over });

test('a BU admin manages staff in their own BU', () => {
  assert.equal(canManageAccount(buAdmin, account({}), staff), true);
});

test('a BU admin cannot grant Super Admin or another BU role', () => {
  assert.equal(canManageAccount(buAdmin, account({}), superAdmin), false);
  assert.equal(canManageAccount(buAdmin, account({}), role({ branch_id: 'bu-b' })), false);
});

test('a BU admin cannot touch a Super Admin who has an employee record in their BU', () => {
  assert.equal(canManageAccount(buAdmin, account({ currentRoles: [superAdmin] })), false);
});

test('a BU admin cannot touch people of another BU or an unlinked existing account', () => {
  assert.equal(canManageAccount(buAdmin, account({ employeeBranchIds: ['bu-b'] })), false);
  assert.equal(canManageAccount(buAdmin, account({ currentRoles: [], employeeBranchIds: [] })), false);
});

test('a BU admin may invite a brand-new person into their BU', () => {
  assert.equal(canManageAccount(buAdmin, account({ currentRoles: [], employeeBranchIds: [], hasSignInAccount: false }), staff), true);
});

test('only admins qualify, and a global admin is unrestricted', () => {
  assert.equal(canManageAccount(staff, account({})), false);
  assert.equal(canManageAccount(superAdmin, account({ currentRoles: [superAdmin], employeeBranchIds: ['bu-b'] }), superAdmin), true);
});
