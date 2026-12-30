import assert from 'node:assert/strict';
import test from 'node:test';

const OWN = '00000000-0000-4000-8000-00000000000a';
const OTHER = '00000000-0000-4000-8000-00000000000b';

(globalThis as unknown as { prisma: unknown }).prisma = {
  employees: { findMany: async () => [{ id: 'emp-own', email: 'Own@a.test', phone: '012345678' }] },
  user_role_assignments: { findMany: async () => [{ user_id: 'role-holder', email: 'admin@a.test' }] },
};
const { loadCompanyMembership, managedCompanyId } = await import('../services/account-access.js');

test('only this company\'s employees and role holders are members', async () => {
  const isMember = await loadCompanyMembership(OWN);
  assert.ok(isMember({ userId: 'emp-own' }));
  assert.ok(isMember({ email: ' own@A.test ' }));
  assert.ok(isMember({ userId: 'role-holder' }));
  assert.ok(isMember({ email: '85512345678@phone.hrmsystem.local' }));
  assert.ok(isMember({ roleBranchId: OWN }));
  assert.equal(isMember({ userId: 'emp-other', email: 'x@b.test', roleBranchId: OTHER }), false);
  assert.equal(isMember({}), false);
});

test('a manager without a company gets nothing, a global admin everything', () => {
  const role = { branch_id: null, is_admin: false, allowed_modules: [] as string[] };
  assert.equal(managedCompanyId({ ...role, is_admin: true }), null);
  assert.equal(managedCompanyId({ ...role, branch_id: OWN, is_admin: true }), OWN);
  assert.throws(() => managedCompanyId(role));
  assert.throws(() => managedCompanyId(null));
});
