import assert from 'node:assert/strict';
import test from 'node:test';
import { serializeRoleAssignments } from '../../modules/recruitment/services/hire-data.service.js';

test('hire data serializes bigint role IDs without losing precision', () => {
  assert.deepEqual(serializeRoleAssignments([
    { user_id: 'user-1', role_id: 9_007_199_254_740_993n },
    { user_id: 'user-2', role_id: null },
  ]), [
    { user_id: 'user-1', role_id: '9007199254740993' },
    { user_id: 'user-2', role_id: null },
  ]);
});
