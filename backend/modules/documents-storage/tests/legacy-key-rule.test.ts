import assert from 'node:assert/strict';
import { test } from 'node:test';
import { legacyKeyRule } from '../services/legacy-key-rule.js';

const id = '11111111-1111-4111-8111-111111111111';
const read = (key: string) => legacyKeyRule({ key, action: 'read' });

test('database backups are never reachable', () => {
  assert.equal(read('database-backups/latest.sql.gz'), 'never');
});

test('an unknown path is limited to global administrators', () => {
  assert.deepEqual(read('anything/else.pdf'), []);
  assert.deepEqual(read('employees/not-an-id/file.pdf'), []);
});

test('paths with a record guard are left to that guard', () => {
  assert.equal(read(`employees/${id}/cv.pdf`), 'guarded');
  assert.equal(read('contracts/a.pdf'), 'guarded');
});

test('sensitive legacy folders need their module', () => {
  assert.deepEqual(read('private/warnings/a.pdf'), ['disciplinary']);
  assert.deepEqual(read('private/nssf/a.pdf'), ['employees']);
  assert.deepEqual(read('private/company-docs/a.pdf'), ['documents']);
});

test('public files can be read by anyone signed in but not deleted', () => {
  assert.equal(read('public/it-assets/a.jpg'), 'open');
  assert.notEqual(legacyKeyRule({ key: 'public/it-assets/a.jpg', action: 'write' }), 'open');
});
