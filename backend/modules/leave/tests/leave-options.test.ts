import assert from 'node:assert/strict';
import test from 'node:test';
import { leaveTypePolicyConfigSchema, normalizeLeaveTypePolicyConfig } from '../policies/leave-type-policy-config.js';

const option = { id: 'ml_standard', name: 'Standard Delivery', days: 90 };

test('leave options are kept when saved and stay unset for older settings', () => {
  assert.deepEqual(normalizeLeaveTypePolicyConfig('ML', { leave_options: [option] }).leave_options, [option]);
  const translated = { ...option, name_km: 'សម្រាលកូនធម្មតា' };
  assert.deepEqual(normalizeLeaveTypePolicyConfig('ML', { leave_options: [translated] }).leave_options, [translated]);
  assert.deepEqual(normalizeLeaveTypePolicyConfig('ML', { leave_options: [] }).leave_options, []);
  assert.equal(normalizeLeaveTypePolicyConfig('ML', {}).leave_options, null);
});

test('leave options reject blank names, repeated names and invalid days', () => {
  const valid = (leave_options: unknown) => leaveTypePolicyConfigSchema.safeParse({ leave_options }).success;
  assert.equal(valid([option]), true);
  assert.equal(valid([]), true);
  assert.equal(valid([{ ...option, name_km: '' }]), true);
  assert.equal(valid([{ ...option, name_km: 'x'.repeat(201) }]), false);
  assert.equal(valid([{ ...option, name: ' ' }]), false);
  assert.equal(valid([option, { ...option, id: 'other', name: 'standard delivery' }]), false);
  assert.equal(valid([{ ...option, days: 367 }]), false);
  assert.equal(valid([{ ...option, days: 1.5 }]), false);
});
