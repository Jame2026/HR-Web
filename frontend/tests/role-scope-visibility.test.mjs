import assert from 'node:assert/strict';
import test from 'node:test';
import { shouldShowRoleScope } from '../src/features/system-admin-audit/admin/constants/roleScopeVisibility.ts';

const oneCompany = { branches: [{}], roleName: 'HR Staff', openedWithScope: false };

test('one business unit without sites leaves nothing to choose', () => {
  assert.equal(shouldShowRoleScope(oneCompany), false);
});

test('several business units or any site show the fields', () => {
  assert.equal(shouldShowRoleScope({ ...oneCompany, branches: [{}, {}] }), true);
  assert.equal(shouldShowRoleScope({ ...oneCompany, branches: [{}, { is_site: true }] }), true);
});

test('a scoped role or a Branch Admin can still set its company', () => {
  assert.equal(shouldShowRoleScope({ ...oneCompany, openedWithScope: true }), true);
  assert.equal(shouldShowRoleScope({ ...oneCompany, roleName: 'Branch Admin' }), true);
});
