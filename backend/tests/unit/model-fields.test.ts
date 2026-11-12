import assert from 'node:assert/strict';
import test from 'node:test';
import { parseModelData, serializeModelRow } from '../../services/model-fields.js';

const blocked = ['id', 'created_at', 'deleted_at'];

test('create requires columns without defaults', () => {
  const { errors } = parseModelData('onboarding_checklist_tasks', { task_name: 'Laptop' }, { mode: 'create', protected: blocked });
  assert.deepEqual(errors, ['onboarding_request_id is required']);
});

test('converts types and rejects bad UUIDs, unknown and protected keys', () => {
  const ok = parseModelData('onboarding_checklist_tasks', { completed: true, sort_order: '3', due_date: '2026-11-01' }, { mode: 'update', protected: blocked });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.data.sort_order, 3);
  assert.equal((ok.data.due_date as Date).toISOString().slice(0, 10), '2026-11-01');
  const bad = parseModelData('onboarding_checklist_tasks', { onboarding_request_id: 'x', id: 'y', nope: 1, completed: 'yes' }, { mode: 'update', protected: blocked });
  assert.equal(bad.errors.length, 4);
});

test('serializes date-only columns as YYYY-MM-DD', () => {
  const row = serializeModelRow('offboarding_requests', { last_day: new Date('2026-12-31T00:00:00.000Z'), created_at: new Date('2026-10-30T05:00:00.000Z') });
  assert.equal(row.last_day, '2026-12-31');
  assert.ok(row.created_at instanceof Date);
});
