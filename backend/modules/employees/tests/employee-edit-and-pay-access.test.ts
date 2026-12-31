import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canAccessRecord, resolveModuleAccess, type ModuleRole } from '../../../services/module-access-policy.js';
import { canEditEmployeeRecords } from '../policies/employee-manage-access.js';

const role = (over: Partial<ModuleRole> & { employees_manage?: boolean }) => ({
  name: 'Role', category: 'admin', branch_id: 'bu-a', is_admin: false, allowed_modules: ['employees', 'payroll'], ...over,
});
const me = { employeeId: 'me', branchId: 'bu-a' };
const colleague = { employeeId: 'other', branchId: 'bu-a' };

test('the Employees module alone does not allow editing records', () => {
  assert.equal(canEditEmployeeRecords(role({})), false);
  assert.equal(canEditEmployeeRecords(null), false);
});

test('the switch, admins, full access and company admins may edit records', () => {
  for (const over of [{ employees_manage: true }, { is_admin: true }, { allowed_modules: ['*'] }, { name: 'Branch Admin' }]) {
    assert.equal(canEditEmployeeRecords(role(over)), true, JSON.stringify(over));
  }
});

test('the payroll module without the switch shows only own pay', () => {
  const access = resolveModuleAccess(role({}), 'payroll', me);
  assert.equal(access.hasModule, false);
  assert.equal(canAccessRecord(access, colleague), false);
  assert.equal(canAccessRecord(access, me), true);
});

test('the switch or admin access shows pay within the company only', () => {
  for (const over of [{ payroll_view_all_employees: true }, { is_admin: true }, { allowed_modules: ['*'] }]) {
    const access = resolveModuleAccess(role(over), 'payroll', me);
    assert.equal(canAccessRecord(access, colleague), true, JSON.stringify(over));
    assert.equal(canAccessRecord(access, { employeeId: 'x', branchId: 'bu-b' }), false);
  }
});

test('other modules do not depend on the payroll switch', () => {
  assert.equal(resolveModuleAccess(role({}), 'employees', me).hasModule, true);
});
