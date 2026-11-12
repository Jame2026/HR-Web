import assert from 'node:assert/strict';
import test from 'node:test';
import { selectLeavePolicy, type LeavePolicyGroup } from '../../modules/leave/policies/leave-policy-selection.js';

const employee = { bu_full_name: 'Company A', site: 'Head Office', department: 'HR', position: 'Officer', employment_type: 'Full Time' };
const group = (id: string, order: number, overrides: Partial<LeavePolicyGroup> = {}): LeavePolicyGroup => ({
  id, sort_order: order, business_units: [], sites: [], departments: [], positions: [], employee_types: [], steps: [{ id: 'step' }], ...overrides,
});

test('matching uses every configured dimension and priority', () => {
  const candidates = [group('wrong-unit', 1, { business_units: ['Company B'] }), group('fallback', 20), group('specific', 5, { sites: [' head office '], departments: ['hr'] })];
  const result = selectLeavePolicy(candidates, employee);
  assert.equal(result.state, 'selected');
  if (result.state === 'selected') assert.equal(result.group.id, 'specific');
});

test('ambiguous, missing and empty policies fail closed', () => {
  assert.equal(selectLeavePolicy([group('a', 1), group('b', 1)], employee).state, 'invalid');
  assert.equal(selectLeavePolicy([group('a', 1, { sites: ['Other'] })], employee).state, 'invalid');
  assert.equal(selectLeavePolicy([group('a', 1, { steps: [] })], employee).state, 'invalid');
  assert.equal(selectLeavePolicy([group('a', 1, { sites: ['Head Office'] })], { ...employee, site: null }).state, 'invalid');
});
