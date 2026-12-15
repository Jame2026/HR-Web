import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { readApprovalState, getApprovalDecisionRole } from '../../modules/approval-flows/approval-flow.service.js';

const require = createRequire(import.meta.url);
const id = '11111111-1111-4111-8111-111111111111';

/** Exercise the actual HTTP handlers with isolated authentication and transactional storage. */
function fixture(
  access = { global: true, employeeId: null as string | null, isSuperAdmin: false },
  flowReviewer?: { employeeId: string; userId: string },
) {
  const routes = new Map<string, Function>();
  const row = { updated_at: new Date(), approver_id: null as string | null, id, employee_id: id, branch_id: null, status: 'pending', date: new Date('2026-12-09'), employees_time_requests_employee_idToemployees: { reports_to: null as string | null } };
  let failSync = false;
  let loseDecisionRace = false;
  let syncCount = 0;
  const auditDescriptions: string[] = [];
  const notifications: { recipient_user_id: string; title: string; entity_id: string }[] = [];
  let reviewerSetting: string | undefined;
  const tx = {
    time_requests: {
      updateMany: async ({ where, data }: any) => {
        assert.equal(where.status, 'pending');
        assert.equal(where.deleted_at, null);
        if (loseDecisionRace || row.status !== 'pending') return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      },
      findUniqueOrThrow: async () => ({ ...row }),
    },
  };
  const prisma = {
    time_requests: { findFirst: async () => ({ ...row }), findMany: async () => [{ ...row }] },
    approval_instances: {
      findMany: async () => flowReviewer ? [{
        id: 'approval', request_id: row.id, status: 'pending', version: 0, decisions: [],
        flow_snapshot: { name: 'Time Request', stages: [{
          number: 1, mode: 'OR',
          groups: [[{ employeeId: flowReviewer.employeeId, userIds: [flowReviewer.userId], name: 'Reviewer' }]],
        }] },
      }] : [],
    },
    system_settings: {
      findUnique: async ({ where }: { where: { key: string } }) => {
        assert.equal(where.key, 'time_request_hr_reviewer_ids');
        return reviewerSetting === undefined ? null : { value: reviewerSetting };
      },
      upsert: async ({ where, update }: { where: { key: string }; update: { value: string } }) => {
        assert.equal(where.key, 'time_request_hr_reviewer_ids');
        reviewerSetting = update.value;
      },
    },
    employees: {
      count: async ({ where }: { where: { id: { in: string[] } } }) => Number(where.id.in.includes(id)),
      findMany: async () => [{ id, email: 'hr@example.test' }],
    },
    user_role_assignments: { findMany: async () => [{ user_id: 'hr-user' }, { user_id: 'hr-user' }, { user_id: 'actor' }] },
    notifications: { createMany: async ({ data }: { data: typeof notifications }) => { notifications.push(...data); } },
    audit_logs: { create: async ({ data }: { data: { description: string } }) => { auditDescriptions.push(data.description); } },
    $transaction: async (fn: Function) => {
      const previous = { ...row };
      try { return await fn(tx); }
      catch (error) { Object.assign(row, previous); throw error; }
    },
  };
  const source = fs.readFileSync(new URL('../../modules/attendance/controllers/time-request.controller.ts', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports: {}, Date, require: (name: string) => {
      if (name === 'express') return { Router: () => ({ use() {}, get(path: string, fn: Function) { routes.set(`GET ${path}`, fn); }, post(path: string, fn: Function) { routes.set(`POST ${path}`, fn); }, put(path: string, fn: Function) { routes.set(`PUT ${path}`, fn); }, delete() {} }) };
      if (name === 'zod') return require('zod');
      if (name.includes('approval-module-actions')) return { applyApprovalDecisionToModule: async () => { throw Error('approval flow not expected'); } };
      if (name.includes('attendance-leave-calendar')) return { attachLeaveToRecords: async (rows: unknown[]) => ({ rows: rows.map(row => ({ ...(row as object), leave: null })) }), loadHolidayDates: async () => new Set<string>() };
      if (name.includes('approval-flow.service')) return { readApprovalState, getApprovalDecisionRole, findRequestApproval: async () => null, prepareRequestApproval: async () => null };
      if (name.includes('database')) return { prisma };
      if (name.includes('time-request-attendance')) return { syncTimeRequestAttendance: async (client: unknown) => { assert.equal(client, tx); if (failSync) throw Error('Attendance write failed'); syncCount++; } };
      if (name.includes('self-attendance-context') || name.includes('time-request-calculation')) return {};
      if (name.includes('auth.middleware')) return { authenticate() {} };
      if (name.includes('module-access')) return { getModuleAccess: async () => access, assertRecordAccess() {} };
      if (name.includes('http-error')) return { ConflictError: Error, ForbiddenError: Error, NotFoundError: Error, ValidationError: Error };
      throw Error(`Unexpected dependency: ${name}`);
    },
  });
  return {
    row, auditDescriptions, notifications, fail: () => { failSync = true; }, recover: () => { failSync = false; }, loseRace: () => { loseDecisionRace = true; }, syncCount: () => syncCount,
    call: async (path = '/:id/approve', body = { remark: 'Verified punches' } as Record<string, unknown>, method = 'POST') => {
      let error: Error | undefined;
      let response: any;
      await routes.get(`${method} ${path}`)!({ params: { id }, query: {}, body, user: { email: 'review@example.test', id: 'actor', employeeId: access.employeeId } }, { json(value: any) { response = value; } }, (value: Error) => { error = value; });
      return { error, response };
    },
  };
}

test('the Time Request list exposes a decision version to the current reviewer only', async () => {
  const reviewerId = '11111111-1111-4111-8111-111111111112';
  for (const userId of ['actor', 'other-reviewer']) {
    const f = fixture(
      { global: true, employeeId: reviewerId, isSuperAdmin: true },
      { employeeId: reviewerId, userId },
    );
    const { response, error } = await f.call('/', {}, 'GET');
    assert.equal(error, undefined);
    assert.equal(response.data[0].approval_instance_id, 'approval');
    assert.equal(response.data[0].approval_decision_version, userId === 'actor' ? 0 : undefined);
  }
});

test('Time Request reviewer settings are private and persist independently from Leave', async () => {
  const admin = fixture({ global: true, employeeId: null, isSuperAdmin: true });
  const reviewer = fixture();
  assert.match((await reviewer.call('/hr-reviewers', { ids: [id] }, 'PUT')).error?.message ?? '', /Super Admins/);
  assert.equal((await admin.call('/hr-reviewers', {}, 'GET')).response.data, '[]');
  assert.match((await admin.call('/hr-reviewers', { ids: ['invalid'] }, 'PUT')).error?.message ?? '', /valid HR reviewers/);
  assert.equal((await admin.call('/hr-reviewers', { ids: [id, id] }, 'PUT')).error, undefined);
  assert.equal((await admin.call('/hr-reviewers', {}, 'GET')).response.data, JSON.stringify([id]));
  assert.equal((await admin.call()).error, undefined);
  assert.deepEqual(admin.notifications.map(row => [row.recipient_user_id, row.title, row.entity_id]), [['hr-user', 'Time Request (CC)', id]]);
  assert.equal((await admin.call('/hr-reviewers', { ids: [] }, 'PUT')).response.data, '[]');
});

test('approval commits attendance inside the same transaction', async () => {
  const f = fixture();
  const result = await f.call();
  assert.equal(result.error, undefined);
  assert.equal(f.row.status, 'approved');
  assert.equal(f.syncCount(), 1);
  assert.equal(result.response.data.status, 'approved');
});

test('attendance failure rolls approval back and permits retry', async () => {
  const f = fixture(); f.fail();
  assert.match((await f.call()).error!.message, /Attendance write failed/);
  assert.equal(f.row.status, 'pending');
  f.recover();
  assert.equal((await f.call()).error, undefined);
  assert.equal(f.row.status, 'approved');
});

test('losing the pending decision race does not sync attendance', async () => {
  const f = fixture(); f.loseRace();
  assert.match((await f.call()).error!.message, /already decided or deleted/);
  assert.equal(f.syncCount(), 0);
});

test('rejection cannot overwrite a concurrent approval', async () => {
  const f = fixture(); f.loseRace();
  assert.match((await f.call('/:id/reject', { reason: 'Incorrect times' })).error!.message, /already decided or deleted/);
});

test('creation rejects an empty time adjustment', async () => {
  const f = fixture();
  const result = await f.call('/', { employee_id: id, date: '2026-12-09', request_type: 'both', reason: 'Correction' });
  assert.match(result.error!.message, /Invalid time-request data/);
});

test('void preserves the request and records the remark without applying attendance', async () => {
  const f = fixture();
  const result = await f.call('/:id/void', { remark: '  Duplicate request  ' });
  assert.equal(result.error, undefined);
  assert.equal(result.response.data.status, 'cancelled');
  assert.equal(f.syncCount(), 0);
  assert.match(f.auditDescriptions[0], /Remark: Duplicate request$/);
  assert.match((await f.call()).error!.message, /already cancelled/);
});

test('void cannot overwrite a concurrent decision', async () => {
  const f = fixture();
  f.loseRace();
  assert.match((await f.call('/:id/void')).error!.message, /already decided or deleted/);
  assert.equal(f.auditDescriptions.length, 0);
});

test('approval records the required remark', async () => {
  const f = fixture();
  const result = await f.call('/:id/approve', { remark: 'Confirmed with supervisor' });
  assert.equal(result.error, undefined);
  assert.match(f.auditDescriptions[0], /Remark: Confirmed with supervisor$/);
});

test('approve and void require a non-blank reason before deciding the request', async () => {
  for (const action of ['approve', 'void']) {
    for (const body of [{}, { remark: '   ' }]) {
      const f = fixture();
      const result = await f.call(`/:id/${action}`, body);
      assert.match(result.error!.message, /reason is required/);
      assert.equal(f.row.status, 'pending');
      assert.equal(f.syncCount(), 0);
    }
  }
});

test('Super Admins can review their own pending request while other reviewers cannot', async () => {
  const cases = [
    { action: 'approve', body: { remark: 'Confirmed' }, status: 'approved' },
    { action: 'reject', body: { reason: 'Incorrect time' }, status: 'rejected' },
    { action: 'void', body: { remark: 'Duplicate' }, status: 'cancelled' },
  ];
  for (const { action, body, status } of cases) {
    const admin = fixture({ global: true, employeeId: id, isSuperAdmin: true });
    const result = await admin.call(`/:id/${action}`, body);
    assert.equal(result.error, undefined);
    assert.equal(result.response.data.status, status);

    const reviewer = fixture({ global: true, employeeId: id, isSuperAdmin: false });
    assert.ok((await reviewer.call(`/:id/${action}`, body)).error);
    assert.equal(reviewer.row.status, 'pending');
  }
});

test('an assigned reviewer or line supervisor can approve a pending request', async () => {
  const reviewerId = '11111111-1111-4111-8111-111111111112';
  for (const usesAssignedApprover of [true, false]) {
    const f = fixture({ global: false, employeeId: reviewerId, isSuperAdmin: false });
    if (usesAssignedApprover) f.row.approver_id = reviewerId;
    else f.row.employees_time_requests_employee_idToemployees.reports_to = reviewerId;

    const result = await f.call();
    assert.equal(result.error, undefined);
    assert.equal(result.response.data.status, 'approved');
    assert.equal(result.response.data.approved_by, reviewerId);
    assert.equal(f.syncCount(), 1);
  }
});

test('an unassigned reviewer without global access cannot decide a request', async () => {
  const f = fixture({ global: false, employeeId: '11111111-1111-4111-8111-111111111112', isSuperAdmin: false });
  f.row.approver_id = '11111111-1111-4111-8111-111111111113';

  for (const [action, body] of [
    ['approve', { remark: 'Verified punches' }],
    ['reject', { reason: 'Incorrect punches' }],
    ['void', { remark: 'Duplicate' }],
  ] as const) {
    assert.ok((await f.call(`/:id/${action}`, body)).error);
  }

  assert.equal(f.row.status, 'pending');
  assert.equal(f.syncCount(), 0);
});
