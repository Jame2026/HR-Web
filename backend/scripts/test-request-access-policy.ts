import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canFileForEmployee, resolveRequestAccess } from '../services/request-access-policy.js';

const employee = { id: 'member', branch_id: 'A', reports_to: 'manager', head_of_department_id: 'head' };

for (const module of ['missions', 'attendance'] as const) {
  const role = { branch_id: 'A', is_admin: false, allowed_modules: [module], category: 'line_manager' };
  test(module + ' scopes manager filing to direct reports and department members', () => {
    for (const employeeId of ['manager', 'head']) {
      const access = resolveRequestAccess(role, module, { employeeId });
      assert.equal(canFileForEmployee(access, employee), true);
      assert.equal(canFileForEmployee(access, { ...employee, branch_id: 'B' }), false);
    }
    for (const employeeId of ['peer', null]) {
      const access = resolveRequestAccess(role, module, { employeeId });
      assert.equal(canFileForEmployee(access, employee), false);
    }
  });

  test(module + ' denies missing module grants and missing branch scope for other employees', () => {
    const user = { employeeId: 'manager' };
    assert.equal(canFileForEmployee(resolveRequestAccess(null, module, user), employee), false);
    assert.equal(canFileForEmployee(resolveRequestAccess({ ...role, branch_id: null }, module, user), employee), false);
    assert.equal(canFileForEmployee(resolveRequestAccess(null, module, { employeeId: employee.id }), employee), true);
  });

  test(module + ' distinguishes branch administration from direct recording authority', () => {
    const admin = { ...role, is_admin: true, category: 'admin' };
    const scoped = resolveRequestAccess(admin, module, {});
    assert.equal(scoped.isSuperAdmin, false);
    assert.equal(canFileForEmployee(scoped, employee), true);
    assert.equal(canFileForEmployee(scoped, { ...employee, branch_id: 'B' }), false);
    const global = resolveRequestAccess({ ...admin, branch_id: null }, module, {});
    assert.equal(global.isSuperAdmin, true);
    assert.equal(canFileForEmployee(global, employee), true);
    const wildcard = resolveRequestAccess({ ...role, branch_id: null, allowed_modules: ['*'], name: 'Super Admin' }, module, {});
    assert.equal(wildcard.isSuperAdmin, false);
    assert.equal(wildcard.global, false);
  });
}
