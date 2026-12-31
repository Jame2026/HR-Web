import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canGrantRole, type GrantRole } from '../policies/role-grant-policy.js';

const role = (over: Partial<GrantRole>): GrantRole => ({ name: 'Role', category: 'admin', branch_id: 'bu-a', is_admin: false, allowed_modules: [], ...over });
const buAdmin = role({ name: 'Branch Admin', allowed_modules: ['employees', 'leave', 'terminal'], employees_manage: true, leave_approve: true, attendance_view_all_employees: true });
const flagAdmin = role({ is_admin: true });

test('a BU admin grants roles within their own permissions', () => {
  const target = role({ allowed_modules: ['employees', 'leave:approve', 'terminal-devices'], leave_approve: true, attendance_view_own_branch: true });
  assert.equal(canGrantRole(buAdmin, target), true);
});

test('a BU admin cannot grant a module or permission they lack', () => {
  assert.equal(canGrantRole(buAdmin, role({ allowed_modules: ['payroll'] })), false);
  assert.equal(canGrantRole(buAdmin, role({ payroll_view_all_employees: true })), false);
  assert.equal(canGrantRole(buAdmin, role({ hiring_requests_chairman_approve: true })), false);
});

test('the admin flag covers modules and data access but not sign-off powers', () => {
  assert.equal(canGrantRole(flagAdmin, role({ allowed_modules: ['payroll'], payroll_view_all_employees: true })), true);
  assert.equal(canGrantRole(flagAdmin, role({ candidate_approval_chairwoman_sign: true })), false);
});

test('self-service modules on an employee role do not need to be held', () => {
  const employee = role({ name: 'Employee', category: 'employee', allowed_modules: ['payroll', 'self-service'] });
  assert.equal(canGrantRole(buAdmin, employee), true);
  assert.equal(canGrantRole(buAdmin, { ...employee, category: 'admin' }), false);
  assert.equal(canGrantRole(buAdmin, { ...employee, allowed_modules: ['settings'] }), false);
});

test('a BU admin cannot grant a super_admin category role or another company role', () => {
  assert.equal(canGrantRole(buAdmin, role({ category: 'super_admin' })), false);
  assert.equal(canGrantRole(flagAdmin, role({ branch_id: 'bu-b' })), false);
});
