import assert from 'node:assert/strict';
import test from 'node:test';
import { grantsOvertime } from '../services/overtime-access.js';
import { resolveModuleAccess } from '../../../services/module-access-policy.js';

const role = (allowed_modules: string[]) => ({ branch_id: 'bu-a', is_admin: false, category: 'admin', allowed_modules });

test('attendance alone no longer includes overtime', () => {
  assert.equal(grantsOvertime(role(['attendance'])), false);
  assert.equal(resolveModuleAccess(role(['attendance']), 'overtime', {}).hasModule, false);
});

test('the overtime module, full access or admin include it', () => {
  for (const modules of [['overtime'], ['overtime:approve'], ['*']]) assert.equal(grantsOvertime(role(modules)), true);
  assert.equal(grantsOvertime({ is_admin: true, allowed_modules: [] }), true);
});

test('an employee role may file overtime but not manage others', () => {
  const employee = { ...role(['overtime']), category: 'employee' };
  assert.equal(grantsOvertime(employee), true);
  assert.equal(resolveModuleAccess(employee, 'overtime', {}).hasModule, false);
});
