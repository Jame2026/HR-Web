import assert from 'node:assert/strict';
import { test } from 'node:test';
import { roleCanManageDocuments, type DocumentRole } from '../services/document-manage-rule.js';

const role = (over: Partial<DocumentRole>): DocumentRole => ({ name: 'Line Manager', category: 'line_manager', is_admin: false, allowed_modules: ['documents'], ...over });

test('admins and non-employee roles with the documents module can manage', () => {
  assert.equal(roleCanManageDocuments(role({ is_admin: true, allowed_modules: [] })), true);
  assert.equal(roleCanManageDocuments(role({ name: 'Branch Admin', category: 'admin' })), true);
  assert.equal(roleCanManageDocuments(role({})), true);
});

test('employee-level roles cannot manage, whatever they are named', () => {
  assert.equal(roleCanManageDocuments(role({ name: 'Sales Staff', category: 'employee' })), false);
  assert.equal(roleCanManageDocuments(role({ name: 'Sales Staff', category: null })), false);
});

test('a role without the documents module cannot manage', () => {
  assert.equal(roleCanManageDocuments(role({ allowed_modules: ['leave'] })), false);
  assert.equal(roleCanManageDocuments(null), false);
});
