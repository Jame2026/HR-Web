import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import express from 'express';
import request from 'supertest';

const admin = { id: randomUUID(), employeeId: randomUUID() };
const viewer = { id: randomUUID(), employeeId: randomUUID() };
const other = randomUUID();
const record = randomUUID();
const audit = [];
const settings = new Map();
const notices = [];
const scopes = {};
const captureList = name => ({ findMany: async ({ where }) => { scopes[name] = where; return []; } });
const person = { id: viewer.employeeId, employee_code: 'A001', display_name: 'Test', email: 'viewer@example.org' };
const db = {
  time_requests: captureList('time'),
  missions: captureList('mission'),
  overtime_records: captureList('overtime'),
  approval_instances: { findMany: async () => [] },
  employees: {
    findFirst: async ({ where }) => where.id === viewer.employeeId ? person : null,
    findMany: async ({ where }) => where.OR?.[0]?.reports_to ? [] : [person],
  },
  notifications: { createMany: async ({ data }) => notices.push(...data) },
  user_role_assignments: {
    findMany: async () => [{ user_id: viewer.id, email: person.email }],
    findFirst: async ({ where }) => ({ app_roles: {
      branch_id: null, is_admin: where.OR[0].user_id === admin.id, allowed_modules: ['leave'],
    } }),
  },
  system_settings: {
    findUnique: async ({ where }) => ({ value: settings.get(where.key) }),
    findMany: async ({ where }) => where.key.in.map(key => ({ key, value: settings.get(key) ?? null })),
    upsert: async ({ create }) => settings.set(create.key, create.value),
  },
  audit_logs: { create: async ({ data }) => audit.push([data.module, data.action, data.metadata.operation].join(':')) },
  $queryRaw: async () => [],
  $transaction: async work => work(db),
};
globalThis.prisma = db;
const { approvalFlowRoutes } = await import('../modules/approval-flows/approval-flow.routes.ts');
const { timeRequestController } = await import('../modules/attendance/controllers/time-request.controller.ts');
const { overtimeRoutes } = await import('../modules/attendance/routes/overtime.routes.ts');
const { missionsRoutes } = await import('../modules/missions/routes/missions.routes.ts');
const { canReadRequests, notifyRequestCc } = await import('../modules/approval-flows/request-access.ts');
const { referenceRoutes } = await import('../modules/reference-tools/reference/routes/reference.routes.ts');
const { leaveRoutes } = await import('../modules/leave/routes/leave.routes.ts');
const { leaveService } = await import('../modules/leave/services/leave.service.ts');
const { leaveRequestMutationService } = await import('../modules/leave/services/leave-request-mutation.service.ts');
const { sanitizeRequest } = await import('../middleware/security/sanitize.middleware.ts');
const { errorHandler } = await import('../middleware/error/error.middleware.ts');
const { systemSettingsService } = await import('../modules/system/settings/services/system-settings.service.ts');
leaveService.listLeaves = async (_branch, employeeId) => employeeId === other ? [{ id: record }] : [];
leaveRequestMutationService.loadLeaves = async () => [{ id: record, employee_id: other, status: 'pending' }];

function api(user) {
  const app = express();
  app.use(express.json());
  app.use(sanitizeRequest);
  if (user) app.use((req, _res, next) => { req.user = user; next(); });
  app.use('/approval-flows', approvalFlowRoutes);
  app.use('/attendance/time-requests', timeRequestController.router);
  app.use('/attendance', overtimeRoutes);
  app.use('/missions', missionsRoutes);
  app.use('/reference', referenceRoutes);
  app.use('/leaves', leaveRoutes);
  app.use(errorHandler);
  return request(app);
}

const path = '/approval-flows/request-access';
const me = '/reference/leave-record-viewers/me';
const filter = '/leaves?employeeId=' + other;
const grant = { role: 'viewer', modules: ['leave'], employeeId: viewer.employeeId, enabled: true };
test('only global admins can inspect or change the list of viewers', async () => {
  await api().get(path).expect(401);
  await api(viewer).get(path).expect(403);
  await api(viewer).put(path).send(grant).expect(403);
  await api(admin).put(path).send({ ...grant, unexpected: true }).expect(400);
  await api(admin).put(path).send({ ...grant, employeeId: other }).expect(400);
  await assert.rejects(systemSettingsService.update({ entries: [{ key: 'leave_record_viewer_ids', value: '[]' }] },
    'Test', 'Test'), /cannot be changed/);
});
test('view-only grant does not authorize mutations and can be revoked', async () => {
  assert.deepEqual((await api(viewer).get(filter).expect(200)).body.data, []);
  await api(admin).put(path).send(grant).expect(200);
  await api(admin).put(path).send(grant).expect(200);
  assert.deepEqual((await api(admin).get(path).expect(200)).body.data[0].viewer, ['leave']);
  assert.equal((await api(viewer).get(me).expect(200)).body.data, true);
  assert.deepEqual((await api(viewer).get(filter).expect(200)).body.data, [{ id: record }]);
  await api(viewer).get('/leaves?includeDeleted=true').expect(403);
  await api(viewer).post('/leaves/bulk-approve').send({ ids: [record] }).expect(403);
  await api(viewer).post('/leaves/' + record + '/cancel').send({ reason: 'test' }).expect(403);
  await api(viewer).delete('/leaves/' + record).expect(403);
  await api(admin).put(path).send({ ...grant, enabled: false }).expect(200);
  assert.equal((await api(viewer).get(me).expect(200)).body.data, false);
  assert.deepEqual((await api(viewer).get(filter).expect(200)).body.data, []);
  assert.deepEqual(audit, ['settings:updated:granted', 'settings:updated:revoked']);
});

test('grants remain independent by role and module, including All and legacy Leave reviewers', async () => {
  const modules = ['leave', 'mission', 'overtime', 'time_request'];
  const update = body => api(admin).put(path).send({ ...grant, ...body }).expect(200);
  const canRead = module => canReadRequests(db, module, viewer.employeeId);
  await api(admin).put(path).send({ ...grant, modules: ['payroll'] }).expect(400);
  await update({ modules: ['mission'] });
  assert.deepEqual(await Promise.all(modules.map(canRead)), [false, true, false, false]);
  await notifyRequestCc(db, 'mission', record, null, 'Submitted');
  assert.equal(notices.length, 0);
  await update({ role: 'cc', modules: ['overtime'] });
  await notifyRequestCc(db, 'overtime', record, null, 'Submitted');
  assert.deepEqual(notices.map(row => row.recipient_user_id), [viewer.id]);
  await update({ modules });
  assert.deepEqual(await Promise.all(modules.map(canRead)), [true, true, true, true]);
  await update({ modules, enabled: false });
  assert.deepEqual(await Promise.all(modules.map(canRead)), [false, false, true, false]);
  await update({ modules, role: 'cc' });
  assert.equal(settings.has('leave_hr_reviewer_ids'), false);
  assert.equal(await canRead('asset_repair'), false);
  await api(viewer).post('/leaves/bulk-approve').send({ ids: [record] }).expect(403);
  await update({ modules, role: 'cc', enabled: false });
  settings.set('leave_hr_reviewer_ids', 'A001');
  const legacy = await api(admin).get(path).expect(200);
  assert.equal(legacy.body.data[0].legacyLeave, true);
  await update({ role: 'cc', enabled: false });
  assert.equal(settings.get('leave_hr_reviewer_ids'), '[]');
});

test('asset request types can be granted and CC notices use sources the database accepts', async () => {
  const update = body => api(admin).put(path).send({ ...grant, ...body }).expect(200);
  const allowed = new Set(['leave', 'attendance', 'system']);
  await update({ modules: ['asset_purchase'] });
  assert.deepEqual((await api(viewer).get('/approval-flows/request-access/me').expect(200)).body.data, ['asset_purchase']);
  assert.equal(await canReadRequests(db, 'asset_repair', viewer.employeeId), false);
  await update({ modules: ['asset_purchase'], enabled: false });
  const all = ['leave', 'mission', 'overtime', 'time_request', 'asset_purchase', 'asset_repair'];
  await update({ role: 'cc', modules: all });
  assert.deepEqual((await api(admin).get(path).expect(200)).body.data[0].cc, all);
  notices.length = 0;
  for (const module of all) await notifyRequestCc(db, module, record, null, 'Submitted');
  assert.equal(notices.length, all.length);
  assert.ok(notices.every(row => allowed.has(row.source)));
  assert.ok(notices.filter(row => row.title.includes('Asset')).every(row => row.title.startsWith('Asset request: ')));
  await update({ role: 'cc', modules: all, enabled: false });
  assert.deepEqual((await api(viewer).get('/approval-flows/request-access/me').expect(200)).body.data, []);
});

test('the three other list routes expand only selected record scopes and restore them on removal', async () => {
  const modules = ['mission', 'time_request', 'overtime'];
  async function readScopes() {
    await api(viewer).get('/attendance/time-requests').expect(200);
    await api(viewer).get('/attendance/overtime').expect(200);
    await api(viewer).get('/missions').expect(200);
    return [
      scopes.mission.AND.OR.some(condition => condition.mission_type),
      !scopes.time.OR,
      Object.keys(scopes.overtime.employees_overtime_records_employee_idToemployees).length === 0,
    ];
  }
  assert.deepEqual(await readScopes(), [false, false, false]);
  await api(admin).put(path).send({ ...grant, modules: ['time_request'] }).expect(200);
  assert.deepEqual(await readScopes(), [false, true, false]);
  await api(admin).put(path).send({ ...grant, modules }).expect(200);
  assert.deepEqual(await readScopes(), [true, true, true]);
  await api(admin).put(path).send({ ...grant, modules, enabled: false }).expect(200);
  assert.deepEqual(await readScopes(), [false, false, false]);
});
