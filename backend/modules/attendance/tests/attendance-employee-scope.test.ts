import assert from 'node:assert/strict';
import { test } from 'node:test';
import { employeeScopeFilter } from '../services/attendance-employee-scope.js';

const manager = { global: false, hasModule: true, branchId: 'branch', employeeId: 'manager' };

test('a manager sees only themselves and the people under them, in any branch', () => {
  assert.deepEqual(employeeScopeFilter(manager, undefined, true), {
    OR: [{ id: 'manager' }, { reports_to: 'manager' }, { head_of_department_id: 'manager' }],
  });
});

test('other pages and accounts keep their current scope', () => {
  assert.deepEqual(employeeScopeFilter(manager), { branch_id: 'branch' });
  assert.deepEqual(employeeScopeFilter({ ...manager, hasModule: false }, undefined, true), { id: 'manager' });
  assert.deepEqual(employeeScopeFilter({ ...manager, employeeId: null }, undefined, true), { branch_id: 'branch' });
  assert.deepEqual(employeeScopeFilter({ ...manager, global: true, branchId: null }, 'other', true), { branch_id: 'other' });
  assert.equal(employeeScopeFilter({ global: false, hasModule: false, branchId: null, employeeId: null }, undefined, true), null);
});
