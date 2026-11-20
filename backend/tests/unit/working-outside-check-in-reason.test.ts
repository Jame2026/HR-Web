import assert from 'node:assert/strict';
import test from 'node:test';
import { CheckInSchema, CheckOutSchema } from '../../modules/attendance/validators/working-outside.validator.js';

const gps = { latitude: 11.5564, longitude: 104.9282, accuracy_m: 12, address: 'Phnom Penh' };

test('check-in accepts the guided reason alongside GPS', () => {
  const parsed = CheckInSchema.safeParse({ employee_code: 'EMP001', ...gps, reason: 'Client meeting' });
  assert.equal(parsed.success, true, parsed.success ? '' : JSON.stringify(parsed.error.issues));
});

test('check-in still works without a reason, so existing callers are unaffected', () => {
  for (const payload of [
    { employee_code: 'EMP001', ...gps },
    { record_id: '6f1e0f9e-1f2a-4b3c-8d4e-5f6a7b8c9d0e', ...gps },
    { employee_code: 'EMP001', ...gps, reason: null },
    { employee_code: 'EMP001', ...gps, reason: '' },
  ]) {
    assert.equal(CheckInSchema.safeParse(payload).success, true, JSON.stringify(payload));
  }
});

test('check-in rejects an over-long reason', () => {
  const parsed = CheckInSchema.safeParse({ employee_code: 'EMP001', ...gps, reason: 'x'.repeat(2001) });
  assert.equal(parsed.success, false);
});

test('check-in rejects unknown keys so the body stays strict', () => {
  const parsed = CheckInSchema.safeParse({ employee_code: 'EMP001', ...gps, not_a_field: true });
  assert.equal(parsed.success, false);
});

test('check-out does not accept the check-in-only reason', () => {
  const parsed = CheckOutSchema.safeParse({ employee_code: 'EMP001', ...gps, reason: 'Client meeting' });
  assert.equal(parsed.success, false, 'reason is a check-in concern; check-out must not silently accept it');
});

test('both schemas still require a record reference', () => {
  assert.equal(CheckInSchema.safeParse({ ...gps }).success, false);
  assert.equal(CheckOutSchema.safeParse({ ...gps }).success, false);
});
