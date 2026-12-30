import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyFields } from '../policies/employee-update-policy.js';

test('changing bank details requires payroll access', () => {
  for (const field of ['bank_accounts', 'bank_account_number', 'bank_name']) {
    assert.equal(classifyFields([field]).payroll, true, field);
  }
});
