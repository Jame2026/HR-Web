import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import express from 'express';
import request from 'supertest';

// This test runs in its own process. Install fixtures before the routers import Prisma.
const branch = randomUUID();
const employee = randomUUID();
const record = randomUUID();
const reviewer = randomUUID();
const calls = [];
const role = { branch_id: branch, is_admin: false, allowed_modules: ['attendance', 'missions'] };
const approval = { id: record, version: 2, participant_user_ids: [reviewer], requester_user_ids: [] };
const db = {
    system_settings: { findMany: async () => [] },
  employees: { findFirst: async () => ({ id: employee, branch_id: branch, reports_to: null, head_of_department_id: null }) },
  user_role_assignments: { findFirst: async () => ({ app_roles: role }) },
  missions: { findFirst: async () => ({ id: record, employees_missions_employee_idToemployees: { id: employee, branch_id: branch } }) },
  time_requests: {
    findFirst: async () => ({ id: record, employee_id: employee, branch_id: branch, status: 'pending', date: new Date() }),
    updateMany: async ({ where }) => { calls.push(where); return { count: 1 }; },
  },
  approval_instances: { findUnique: async () => approval },
  audit_logs: { create: async () => { calls.push('audit'); } },
  $transaction: async callback => callback(db),
};
globalThis.prisma = db;
const { missionsRoutes } = await import('../modules/missions/routes/missions.routes.ts');
const { timeRequestController } = await import('../modules/attendance/controllers/time-request.controller.ts');
const { approvalFlowRoutes } = await import('../modules/approval-flows/approval-flow.routes.ts');
const { errorHandler } = await import('../middleware/error/error.middleware.ts');

function api(user) {
  const app = express();
  app.use(express.json());
  if (user) app.use((req, _res, next) => { req.user = user; next(); });
  app.use('/missions', missionsRoutes);
  app.use('/time-requests', timeRequestController.router);
  app.use('/approvals', approvalFlowRoutes);
  app.use(errorHandler);
  return request(app);
}

const peer = { id: randomUUID(), employeeId: randomUUID(), branchId: branch };
for (const path of ['/missions', '/time-requests', '/approvals/reviews/' + record]) {
  test('anonymous access requires authentication at ' + path, async () => {
    await api().get(path).expect(401);
  });
}
for (const path of ['/missions/', '/time-requests/']) {
  test('branch peer cannot delete a record at ' + path, async () => {
    await api(peer).delete(path + record).send({ reason: 'Test withdrawal' }).expect(403);
    assert.deepEqual(calls, []);
  });
}
for (const module of ['time_request', 'mission']) {
  test(module + ' preview checks reporting relationship', async () => {
    await api(peer).get('/approvals/preview').query({ module, employeeId: employee }).expect(403);
  });
}
test('approval review checks membership and decision version', async () => {
  await api(peer).get('/approvals/reviews/' + record).expect(404);
  await api({ ...peer, id: reviewer }).post('/approvals/reviews/' + record + '/decisions')
    .send({ action: 'approve', version: 1, remark: 'Reviewed' }).expect(409);
  assert.deepEqual(calls, []);
});
test('employee can withdraw their pending time request with an audit entry', async () => {
  await api({ ...peer, employeeId: employee }).delete('/time-requests/' + record)
    .send({ reason: 'Submitted in error' }).expect(200);
  assert.deepEqual(calls, [{ id: record, status: 'pending', deleted_at: null }, 'audit']);
});

test('mission attachments support legacy URLs and bounded collections without changing the database', async () => {
  const { missionAttachments } = await import('../modules/missions/missions/services/mission-attachments.ts');
  const files = Array.from({ length: 10 }, (_, i) => ({ url: 'https://storage.invalid/' + i, name: i + '.pdf' }));
  assert.deepEqual(missionAttachments(null), []);
  assert.deepEqual(missionAttachments(files[0].url, files[0].name), [files[0]]);
  assert.deepEqual(missionAttachments(JSON.stringify(files)), files);
  for (const invalid of ['[', '[]', '[{}]', JSON.stringify([files[0], files[0]]),
    JSON.stringify([...files, { url: 'other', name: 'extra' }])]) {
    assert.throws(() => missionAttachments(invalid), { statusCode: 400 });
  }
});

test('every added mission file must belong to the uploader and the mission employee', async t => {
  const { validateMissionAttachments } = await import('../modules/missions/missions/services/mission-attachment-access.ts');
  const { storageService } = await import('../shared/storage/storage.service.ts');
  const user = randomUUID();
  const req = { user: { id: user }, headers: {} };
  db.employees.findUnique = async ({ where }) => ({ id: where.id });
  t.after(() => { delete db.employees.findUnique; });
  t.mock.method(storageService, 'keyFromPublicUrl', url => url.startsWith('https://storage.invalid/') ? new URL(url).pathname.slice(1) : null);
  t.mock.method(storageService, 'getObjectInfo', async key => ({
    metadata: { 'uploaded-by': key.endsWith('foreign.pdf') ? reviewer : user },
    size: key.endsWith('large.pdf') ? 11 * 1024 * 1024 : 200,
  }));
  const file = name => ({ name, url: 'https://storage.invalid/private/employees/' + employee + '/missions/' + name });
  const pair = second => JSON.stringify([file('first.pdf'), second]);
  await validateMissionAttachments(req, employee, pair(file('second.pdf')));
  await validateMissionAttachments(req, employee, pair(file('foreign.pdf')), file('foreign.pdf').url);
  await assert.rejects(validateMissionAttachments(req, employee, pair(file('foreign.pdf'))), { statusCode: 403 });
  await assert.rejects(validateMissionAttachments(req, employee, pair(file('large.pdf'))), { statusCode: 400 });
  await assert.rejects(validateMissionAttachments(req, reviewer, pair(file('second.pdf'))), { statusCode: 403 });
  await assert.rejects(validateMissionAttachments(req, employee, pair({ name: 'bad', url: 'https://other.invalid/test' })), { statusCode: 400 });
});
