import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { setImmediate } from 'node:timers/promises';

// Run with node --import tsx --test scripts/test-recycle-bin.mjs. Never construct a live client.
process.env.DB_HOST = '';
process.env.DATABASE_URL = 'postgresql://unused.invalid/test';
const db = globalThis.prisma = {};
const { recycleBinController } = await import('../modules/system/recycle-bin/controllers/recycle-bin.controller.ts');
const { adminAuthService } = await import('../modules/auth/services/admin-auth.service.ts');

const id = '2ec82c12-a221-4e49-95b3-72e36641322f';
const user = { id: 'caller', employeeId: 'employee', email: 'caller@example.test', role: 'Admin', branchId: 'other' };
const role = { name: 'Manager', is_admin: true, branch_id: 'own', allowed_modules: ['it-management'] };
const row = { id, deleted_at: new Date() };

function fixture() {
  const tx = {
    it_asset_assignments: { deleteMany: mock.fn() },
    it_assets: { deleteMany: mock.fn(async () => ({ count: 1 })), updateMany: mock.fn() },
    audit_logs: { create: mock.fn() },
  };
  db.user_role_assignments = { findFirst: async () => ({ app_roles: role }) };
  db.employees = { findFirst: mock.fn(async () => ({ display_name: '  Preferred  ', full_name: 'Full' })) };
  db.it_assets = { findFirst: mock.fn(async () => row) };
  db.$transaction = mock.fn(async work => work(tx));
  return tx;
}

async function invoke(action = 'purge', params = { table: 'it_assets', id }) {
  const result = { headers: {} };
  await recycleBinController[action]({ user, params }, {
    setHeader(name, value) { result.headers[name] = value; },
    json(body) { result.body = body; },
  }, error => { result.error = error; });
  return result;
}

test('branch-scoped lookup overlaps actor resolution; both finish before transactional deletes and audit', async () => {
  const tx = fixture();
  const target = Promise.withResolvers();
  const employee = Promise.withResolvers();
  db.it_assets.findFirst.mock.mockImplementation(() => target.promise);
  db.employees.findFirst.mock.mockImplementation(() => employee.promise);
  const pending = invoke();
  await setImmediate();
  assert.deepEqual(db.it_assets.findFirst.mock.calls[0].arguments[0].where, {
    AND: [{ AND: [{ deleted_at: { not: null } }, { branch_id: 'own' }] }, { id }],
  });
  assert.equal(db.employees.findFirst.mock.callCount(), 1);
  target.resolve(row);
  await setImmediate();
  assert.equal(db.$transaction.mock.callCount(), 0);
  employee.resolve({ display_name: '  Preferred  ', full_name: 'Full' });
  const result = await pending;
  assert.deepEqual(result.body, { success: true, data: { id } });
  assert.match(result.headers['Server-Timing'], /^bin-lookup;dur=\d+, bin-tx;dur=\d+$/);
  assert.equal(db.employees.findFirst.mock.callCount(), 1);
  assert.deepEqual(tx.it_asset_assignments.deleteMany.mock.calls[0].arguments[0].where, { asset_id: id });
  assert.deepEqual(tx.it_assets.deleteMany.mock.calls[0].arguments[0].where, { id, deleted_at: { not: null } });
  const { data } = tx.audit_logs.create.mock.calls[0].arguments[0];
  assert.equal(data.actor_name, 'Preferred');
  assert.equal(data.actor_role, user.role);
  assert.equal(data.action, 'deleted');
});

test('module access alone cannot purge; missing scoped targets still take precedence', async () => {
  fixture();
  db.user_role_assignments.findFirst = async () => ({ app_roles: { ...role, is_admin: false } });
  assert.equal((await invoke()).error.statusCode, 403);
  db.it_assets.findFirst = async () => null;
  assert.equal((await invoke()).error.statusCode, 404);
  assert.equal(db.employees.findFirst.mock.callCount(), 0);
  assert.equal(db.$transaction.mock.callCount(), 0);
});

test('actor lookup failure stops deletion; a missing target still returns 404', async () => {
  fixture();
  const failure = new Error('lookup failed');
  db.employees.findFirst = async () => { throw failure; };
  assert.equal((await invoke()).error, failure);
  db.it_assets.findFirst = async () => null;
  assert.equal((await invoke()).error.statusCode, 404);
  assert.equal(db.$transaction.mock.callCount(), 0);
});

test('stale deletes and foreign keys keep their status; audit failure rejects the transaction', async () => {
  const tx = fixture();
  tx.it_assets.deleteMany = async () => ({ count: 0 });
  assert.equal((await invoke()).error.statusCode, 404);
  tx.it_assets.deleteMany = async () => { throw Object.assign(new Error(), { code: 'P2003' }); };
  assert.equal((await invoke()).error.statusCode, 409);
  assert.equal(tx.audit_logs.create.mock.callCount(), 0);
  const failure = new Error('audit failed');
  tx.it_assets.deleteMany = async () => ({ count: 1 });
  tx.audit_logs.create = async () => { throw failure; };
  const result = await invoke();
  assert.equal(result.error, failure);
  assert.deepEqual(result.headers, {});
  await assert.rejects(db.$transaction.mock.calls.at(-1).result, failure);
});

test('account purge stays on the auth path with one coarse duration', async t => {
  fixture();
  const manage = t.mock.method(adminAuthService, 'manageRole', async () => ({}));
  const result = await invoke('purge', { table: 'user_role_assignments', id: '42' });
  assert.deepEqual(manage.mock.calls[0].arguments, [user.id, user.email, { action: 'delete_user_forever', assignmentId: 42 }]);
  assert.deepEqual(result.body, { success: true, data: { id: 42 } });
  assert.match(result.headers['Server-Timing'], /^bin-account;dur=\d+$/);
  assert.equal(db.employees.findFirst.mock.callCount(), 0);
  assert.equal(db.$transaction.mock.callCount(), 0);
});

test('restore retains the actor fallback and transactional audit without DELETE timing', async () => {
  const tx = fixture();
  db.employees.findFirst = async () => null;
  const result = await invoke('restore');
  assert.deepEqual(result.body, { success: true, data: { id } });
  assert.deepEqual(result.headers, {});
  const { data } = tx.audit_logs.create.mock.calls[0].arguments[0];
  assert.equal(data.actor_name, user.email);
  assert.equal(data.action, 'updated');
});
