import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyFields, parseEmployeePatch } from '../../services/employee-update-policy.js';

test('converts dates, decimals and clears optional fields', () => {
  const { data, errors } = parseEmployeePatch({ join_date: '2025-09-15', basic_salary: '1200.50', nssf_number: '', avatar_url: null });
  assert.deepEqual(errors, []);
  assert.equal((data.join_date as Date).toISOString(), '2025-09-15T00:00:00.000Z');
  assert.equal(data.basic_salary, 1200.5);
  assert.equal(data.nssf_number, null);
  assert.equal(data.avatar_url, null);
});

test('rejects protected, unknown and badly typed fields', () => {
  const { errors } = parseEmployeePatch({ id: 'x', deleted_at: null, hacker: 1, annual_leave_days: 'many', first_name: '' });
  assert.equal(errors.length, 5);
});

test('rejects an empty update', () => {
  assert.deepEqual(parseEmployeePatch({}).errors, ['No fields to update']);
});

test('classifies payroll and self-editable fields', () => {
  assert.deepEqual(classifyFields(['phone', 'avatar_url']), { payroll: false, selfOnly: true });
  assert.deepEqual(classifyFields(['phone', 'basic_salary']), { payroll: true, selfOnly: false });
  assert.deepEqual(classifyFields(['branch_id']), { payroll: false, selfOnly: false });
});
