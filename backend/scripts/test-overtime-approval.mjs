import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import express from 'express';
import request from 'supertest';

const branch = randomUUID();
const employee = randomUUID();
const manager = randomUUID();
const filer = randomUUID();
const record = randomUUID();
const review = randomUUID();
let assigned = true;
let instance;
let overtime;
const notices = [];
const audits = [];
const db = {
    system_settings: { findMany: async () => [] },
  employees: {
    findFirst: async ({ where }) => ({ id: where.id, branch_id: branch, reports_to: manager }),
    findMany: async () => [{ id: manager, display_name: 'Team Manager' }],
  },
  user_role_assignments: {
    findFirst: async () => ({ app_roles: { branch_id: branch, allowed_modules: ['attendance'] } }),
    findMany: async () => [employee, manager].map(user_id => ({ user_id })),
  },
  approval_flow_assignments: {
    findMany: async ({ where }) => assigned && where.module === 'overtime' ? [{
      flow_id: randomUUID(), flow: { name: 'Overtime review', steps: [{ mode: 'OR', reviewers: [{ type: 'supervisor' }] }] },
    }] : [],
  },
  approval_instances: {
    findMany: async ({ where }) => instance && where.request_id.in.includes(record) ? [instance] : [],
    create: async ({ data }) => {
      instance = { ...data, id: review, decisions: [], status: 'pending', version: 0 };
      return instance;
    },
    findUnique: async () => instance,
    updateMany: async ({ data }) => {
      Object.assign(instance, data, { version: instance.version + 1 });
      return { count: 1 };
    },
  },
  overtime_records: {
    findMany: async ({ take }) => {
      assert.equal(take, 500);
      return [{
        ...overtime,
        employees_overtime_records_employee_idToemployees: { branch_id: branch, reports_to: manager },
        users: { raw_user_meta_data: { display_name: 'Test creator', other: 'Private field' } },
      }];
    },
    create: async ({ data }) => {
      overtime = { ...data, id: record };
      return overtime;
    },
    findUnique: async () => overtime,
    findFirst: async () => ({ ...overtime, employees_overtime_records_employee_idToemployees: { branch_id: branch, reports_to: manager } }),
    updateMany: async ({ data, where }) => {
      assert.equal(where.status, 'pending');
      assert.equal(where.employee_id, employee);
      Object.assign(overtime, data);
      return { count: 1 };
    },
  },
  notifications: { createMany: async ({ data }) => notices.push(...data) },
  audit_logs: { create: async ({ data }) => {
    if (data.entity_type === 'overtime_records') {
      assert.ok(['created', 'updated', 'deleted'].includes(data.action), 'Unexpected overtime audit action');
      audits.push(data);
    }
    return {};
  } },
  $transaction: async callback => callback(db),
};
globalThis.prisma = db;
const { overtimeRoutes } = await import('../modules/attendance/routes/overtime.routes.ts');
const { approvalFlowRoutes } = await import('../modules/approval-flows/approval-flow.routes.ts');
const { errorHandler } = await import('../middleware/error/error.middleware.ts');

function api(id) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = { id, employeeId: id, branchId: branch };
    next();
  });
  app.use('/attendance', overtimeRoutes);
  app.use('/approvals', approvalFlowRoutes);
  app.use(errorHandler);
  return request(app);
}

const body = {
  employee_id: employee, overtime_type: 'Regular', from_date: '2026-12-18', to_date: '2026-12-18',
  time_in: '17:00', time_out: '18:00', reason: 'Test',
};
const path = '/attendance/overtime';
const decision = '/approvals/reviews/' + review + '/decisions';
test('missing assignment, wrong self and pre-approved requests cannot create records', async () => {
  assigned = false;
  await api(employee).post(path).send({ ...body, mode: 'request' }).expect(409);
  await api(filer).post(path).send({ ...body, mode: 'request' }).expect(403);
  await api(filer).post(path).send({ ...body, mode: 'request_for', status: 'approved' }).expect(400);
  assert.equal(overtime, undefined);
  assigned = true;
});

for (const [mode, creator, action, expected] of [
  ['request', employee, 'approve', 'approved'],
  ['request_for', filer, 'reject', 'rejected'],
  ['request_for', filer, 'cancel', 'cancelled'],
]) {
  test(mode + ' resolves the employee supervisor and supports ' + action, async () => {
    notices.length = 0;
    const preview = await api(creator).get('/approvals/preview').query({ module: 'overtime', employeeId: employee }).expect(200);
    assert.equal(preview.body.data.name, 'Overtime review');
    await api(creator).post(path).send({ ...body, mode }).expect(201);
    assert.equal(overtime.status, 'pending');
    assert.equal(instance.request_id, record);
    assert.ok(instance.requester_user_ids.includes(creator));
    assert.ok(instance.requester_user_ids.includes(employee));
    assert.equal(notices[0].recipient_user_id, manager);
    const reviewer = (await api(manager).get(path).expect(200)).body.data[0];
    assert.equal(reviewer.can_decide, true);
    assert.equal(reviewer.approval_decision_version, 0);
    assert.equal(reviewer.approval_instance_id, review);
    assert.equal(reviewer.can_delete, false);
    const own = (await api(employee).get(path).expect(200)).body.data[0];
    assert.equal(own.can_decide, false);
    assert.equal(own.can_delete, false);
    await api(manager).post(path + '/' + record + '/status').send({ status: 'approved' }).expect(409);
    await api(creator).delete(path + '/' + record).expect(409);
    const payload = { action, version: 0, remark: 'Reviewed' };
    await api(employee).post(decision).send({ ...payload, action: 'approve' }).expect(403);
    await api(action === 'cancel' ? creator : manager).post(decision).send(payload).expect(200);
    assert.equal(overtime.status, expected);
    const completed = (await api(manager).get(path).expect(200)).body.data[0];
    assert.equal(completed.approval_instance_id, review);
    assert.equal(completed.can_decide, false);
    assert.equal(completed.can_delete, true);
    assert.equal(completed.creator_name, 'Test creator');
    assert.equal(completed.users, undefined);
    assert.equal(overtime.approved_by, action === 'approve' ? manager : null);
  });
}

test('direct overtime actions respect ownership and pending status', async () => {
  instance = undefined;
  await api(manager).post(path).send({ ...body, mode: 'direct' }).expect(201);
  const own = (await api(employee).get(path).expect(200)).body.data[0];
  assert.equal(own.can_decide, false);
  assert.equal(own.can_delete, true);
  const reviewer = (await api(manager).get(path).expect(200)).body.data[0];
  assert.equal(reviewer.can_decide, true);
  assert.equal(reviewer.can_delete, true);
  assert.equal(reviewer.approval_instance_id, null);
  overtime.status = 'approved';
  assert.equal((await api(manager).get(path).expect(200)).body.data[0].can_decide, false);
});

const voidPath = path + '/' + record + '/void';
for (const mode of ['request_for', 'direct']) {
  test(mode + ' requires a supervisor, a pending request and a trimmed void reason', async () => {
    instance = undefined;
    await api(filer).post(path).send({ ...body, mode }).expect(201);
    assert.equal(audits.at(-1)?.action, 'created');
    const auditCount = audits.length;
    const row = (await api(manager).get(path).expect(200)).body.data[0];
    assert.equal(row.can_void, true);
    assert.equal((await api(employee).get(path).expect(200)).body.data[0].can_void, false);
    assert.equal((await api(filer).get(path).expect(200)).body.data[0].can_void, false);
    const payload = { version: row.approval_decision_version, remark: '  Duplicate shift  ' };
    await api(employee).post(voidPath).send(payload).expect(403);
    await api(filer).post(voidPath).send(payload).expect(403);
    for (const remark of [undefined, '   ', 'x'.repeat(2001)]) {
      await api(manager).post(voidPath).send({ ...payload, remark }).expect(400);
    }
    await api(manager).post(voidPath).send({ ...payload, version: 99 }).expect(409);
    assert.equal(overtime.status, 'pending');
    await api(manager).post(voidPath).send(payload).expect(200);
    assert.equal(audits.length, auditCount + 1);
    assert.equal(audits.at(-1).action, 'updated');
    assert.equal(audits.at(-1).entity_id, record);
    const saved = (await api(manager).get(path).expect(200)).body.data[0];
    assert.equal(saved.status, 'voided');
    assert.equal(saved.reason, body.reason);
    assert.equal(saved.void_reason, 'Duplicate shift');
    assert.equal(saved.rejection_reason, null);
    assert.equal(saved.can_void, false);
    assert.equal(saved.can_decide, false);
    await api(manager).post(voidPath).send(payload).expect(409);
    if (instance) {
      const result = (await api(manager).get('/approvals/reviews/' + review).expect(200)).body.data;
      assert.equal(result.status, 'voided');
      assert.equal(result.decisions[0].action, 'void');
      assert.equal(result.decisions[0].remark, 'Duplicate shift');
    }
  });
}
