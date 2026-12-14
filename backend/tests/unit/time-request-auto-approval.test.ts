import * as approvalFlow from '../../modules/attendance/services/time-request-approval-flow.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const employeeId = '11111111-1111-4111-8111-111111111111';
const actorId = '22222222-2222-4222-8222-222222222222';
const departmentHeadId = '44444444-4444-4444-8444-444444444444';
const userId = '33333333-3333-4333-8333-333333333333';
const body = { employee_id: employeeId, date: '2026-12-11', request_type: 'both', requested_time_in: '08:00', requested_time_out: '17:00', reason: 'Correct missed punches' };

type TestRule = {
  mode: 'and' | 'or' | 'supervisor';
  departments: string[];
};
function fixture({ global = true, failSync = false, actorEmployeeId = actorId, rules = [] as TestRule[] } = {}) {
  const routes = new Map<string, Function>();
  const saved: any[] = [];
  const synced: any[] = [];
  const audits: any[] = [];
  let directWrites = 0;
  let approvalGroupReads = 0;
  const create = async ({ data }: any) => {
    assert.equal('auto_approve' in data, false, 'transport flag must not enter Prisma data');
    const record = { ...data, id: employeeId, employees_time_requests_employee_idToemployees: { first_name: 'Test', last_name: 'Employee' },
      users: { email: 'creator@example.test', raw_user_meta_data: { full_name: 'Actual Creator', private_value: 'not for client' } },
      employees_time_requests_approved_byToemployees: data.approved_by ? { first_name: 'Admin', last_name: 'Reviewer', display_name: 'Actual Approver' } : null,
    };
    saved.push(record);
    return record;
  };
  const tx = { time_requests: { create } };
  const prisma = {
    time_request_approval_groups: { findMany: async () => {
      approvalGroupReads++;
      return rules.map(rule => ({ business_units: [], sites: [], positions: [], employee_types: [], ...rule }));
    } },
    employees: {
      findFirst: async () => ({ id: employeeId, branch_id: null, reports_to: actorId, head_of_department_id: departmentHeadId, department: 'Production' }),
      findMany: async () => [{ id: actorId }, { id: departmentHeadId }],
    },
    time_requests: { create: async (args: any) => { directWrites++; return create(args); } },
    audit_logs: { create: async (args: any) => { audits.push(args.data); } },
    $transaction: async (callback: Function) => {
      const beforeSaved = saved.length; const beforeSynced = synced.length;
      try { return await callback(tx); }
      catch (error) { saved.length = beforeSaved; synced.length = beforeSynced; throw error; }
    },
  };
  const source = fs.readFileSync(new URL('../../modules/attendance/controllers/time-request.controller.ts', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports: {}, Date,
    require: (name: string) => {
      if (name === 'express') return { Router: () => ({ use() {}, get() {}, post(path: string, handler: Function) { routes.set(path, handler); }, put() {}, delete() {} }) };
      if (name.includes('time-request-approval-flow')) return approvalFlow;
      if (name === 'zod') return require('zod');
      if (name.includes('database')) return { prisma };
      if (name.includes('time-request-attendance')) return { syncTimeRequestAttendance: async (client: unknown, request: any) => {
        assert.equal(client, tx); synced.push(request);
        if (failSync) throw Error('Attendance write failed');
      } };
      if (name.includes('self-attendance-context') || name.includes('time-request-calculation')) return {};
      if (name.includes('auth.middleware')) return { authenticate() {} };
      if (name.includes('module-access')) return { getModuleAccess: async () => ({ hasModule: true, global, employeeId: actorEmployeeId }), assertRecordAccess() {} };
      if (name.includes('http-error')) return { ConflictError: Error, ForbiddenError: Error, NotFoundError: Error, ValidationError: Error };
      throw Error(`Unexpected dependency: ${name}`);
    },
  });
  return {
    saved, synced, audits, directWrites: () => directWrites, approvalGroupReads: () => approvalGroupReads,
    call: async (extra: Record<string, unknown> = {}) => {
      let error: Error | undefined; let response: any; let status = 0;
      const res = { status(code: number) { status = code; return res; }, json(value: any) { response = value; } };
      await routes.get('/')!({ body: { ...body, ...extra }, user: { id: userId, email: 'admin@example.test' } }, res, (cause: Error) => { error = cause; });
      return { error, response, status };
    },
  };
}

test('direct entry creates a Record request and syncs attendance in one transaction without an approver', async () => {
  const f = fixture(); const result = await f.call({ auto_approve: true, approver_id: employeeId });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 201);
  assert.equal(result.response.data.status, 'record');
  assert.equal(result.response.data.creator_name, 'Actual Creator');
  assert.equal(result.response.data.approved_by_name, 'Actual Approver');
  assert.equal(result.response.data.users, undefined);
  assert.equal(f.saved[0].approver_id, null);
  assert.equal(f.saved[0].approved_by, actorId);
  assert.ok(f.saved[0].approved_at instanceof Date);
  assert.equal(f.saved[0].created_by, userId);
  assert.equal(f.synced.length, 1);
  assert.equal(f.directWrites(), 0);
  assert.match(f.audits[0].description, /automatically approved and synced/);
});

test('ordinary request creation stays pending and never syncs attendance', async () => {
  const f = fixture(); const result = await f.call({ status: 'approved', approved_by: actorId });
  assert.equal(result.error, undefined);
  assert.equal(result.response.data.status, 'pending');
  assert.equal(result.response.data.creator_name, 'Actual Creator');
  assert.equal(result.response.data.approved_by_name, null);
  assert.equal(f.saved[0].approved_at, undefined);
  assert.equal(f.synced.length, 0);
  assert.equal(f.directWrites(), 1);
});

test('non-global callers cannot bypass approval by submitting the direct-entry flag', async () => {
  const f = fixture({ global: false }); const result = await f.call({ auto_approve: true });
  assert.match(result.error!.message, /Only global administrators/);
  assert.equal(f.saved.length, 0);
  assert.equal(f.synced.length, 0);
});

test('an attendance failure rolls back the automatically approved request', async () => {
  const f = fixture({ failSync: true }); const result = await f.call({ auto_approve: true });
  assert.match(result.error!.message, /Attendance write failed/);
  assert.equal(f.saved.length, 0);
  assert.equal(f.synced.length, 0);
  assert.equal(f.audits.length, 0);
});

test('authorized direct entry can correct the administrator own attendance', async () => {
  const f = fixture({ actorEmployeeId: employeeId }); const result = await f.call({ auto_approve: true });
  assert.equal(result.error, undefined);
  assert.equal(f.saved[0].approved_by, employeeId);
  assert.equal(f.synced.length, 1);
});

test('new requests use the standard approver while approval-flow settings are unpublished', async () => {
  const f = fixture({ rules: [
    { mode: 'supervisor', departments: ['Finance'] },
    { mode: 'and', departments: ['production'] },
    { mode: 'or', departments: [] },
  ] });
  const request = await f.call();
  assert.equal(request.error, undefined);
  assert.equal(f.saved[0].status, 'pending');
  assert.equal(f.saved[0].approver_id, actorId);
  assert.equal(f.saved[0].time_request_approval_progress, undefined);
  assert.equal(f.synced.length, 0);

  const direct = await f.call({ auto_approve: true });
  assert.equal(direct.error, undefined);
  assert.equal(f.saved[1].time_request_approval_progress, undefined);
  assert.equal(f.synced.length, 1);
  assert.equal(f.approvalGroupReads(), 0);
});
