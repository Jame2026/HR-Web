import assert from 'node:assert/strict';
import test from 'node:test';
import { BIN_TABLES, binScopeWhere, canPurge } from '../../modules/system/recycle-bin/services/recycle-bin-registry.js';

const global = { global: true, hasModule: true, branchId: null, employeeId: null };
const company = { global: false, hasModule: true, branchId: null, employeeId: 'e0' };
const branch = { global: false, hasModule: true, branchId: 'b1', employeeId: 'e1' };
const none = { global: false, hasModule: false, branchId: 'b1', employeeId: 'e2' };
const deleted = { deleted_at: { not: null } };

test('callers without the module see nothing', () => {
  assert.equal(binScopeWhere(BIN_TABLES.leave_requests, none), null);
});

test('branch-bound callers are held to their branch whatever they ask for', () => {
  assert.deepEqual(binScopeWhere(BIN_TABLES.leave_requests, branch, 'b2'), { AND: [deleted, { employees: { branch_id: 'b1' } }] });
  assert.deepEqual(binScopeWhere(BIN_TABLES.documents, branch), { AND: [deleted, { branch_id: 'b1' }] });
});

test('branch-bound callers do not get company-wide rows', () => {
  assert.deepEqual(binScopeWhere(BIN_TABLES.announcements, branch), { AND: [deleted, { branch_id: 'b1' }] });
  assert.deepEqual(binScopeWhere(BIN_TABLES.announcements, global, 'b2'), { AND: [deleted, { OR: [{ branch_id: 'b2' }, { branch_id: null }] }] });
});

test('unrestricted callers may filter by branch or see all', () => {
  assert.deepEqual(binScopeWhere(BIN_TABLES.candidates, company, 'b2'), { AND: [deleted, { job_postings: { branch_id: 'b2' } }] });
  assert.deepEqual(binScopeWhere(BIN_TABLES.candidates, company), deleted);
});

test('accounts, reset requests and branches are global-admin only', () => {
  for (const table of ['user_role_assignments', 'password_reset_requests', 'branches'] as const) {
    assert.equal(binScopeWhere(BIN_TABLES[table], company), null, table);
    assert.equal(binScopeWhere(BIN_TABLES[table], branch), null, table);
    assert.deepEqual(binScopeWhere(BIN_TABLES[table], global, 'b1'), deleted, table);
  }
});

test('every table selects id, deleted_at and deleted_by', () => {
  for (const [name, table] of Object.entries(BIN_TABLES)) {
    for (const key of ['id', 'deleted_at', 'deleted_by']) assert.equal(table.select[key], true, `${name}.${key}`);
  }
});

test('permanent delete: global admins, or branch admins inside their branch', () => {
  assert.equal(canPurge(global, BIN_TABLES.branches, false), true);
  assert.equal(canPurge(branch, BIN_TABLES.documents, true), true);
  assert.equal(canPurge(branch, BIN_TABLES.documents, false), false);
  assert.equal(canPurge(company, BIN_TABLES.documents, false), false);
  assert.equal(canPurge(branch, BIN_TABLES.password_reset_requests, true), false);
  assert.equal(canPurge(none, BIN_TABLES.documents, true), false);
});
