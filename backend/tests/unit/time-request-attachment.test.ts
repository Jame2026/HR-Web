import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const id = '11111111-1111-4111-8111-111111111111';

/** Exercise the actual HTTP handlers with isolated authentication and transactional storage. */
function fixture(denied = false) {
  const routes = new Map<string, Function>();
  const row = { id, employee_id: id, branch_id: null, status: 'pending', date: new Date('2026-12-09'), employees_time_requests_employee_idToemployees: {} };
  let failSync = false;
  let loseDecisionRace = false;
  let syncCount = 0;
  const tx = {
    time_requests: {
      updateMany: async ({ where, data }: any) => {
        assert.equal(where.status, undefined);
        assert.equal(where.deleted_at, null);
        if (loseDecisionRace || row.status !== 'pending') return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      },
      findUniqueOrThrow: async () => ({ ...row }),
    },
  };
  const prisma = {
    time_requests: { findFirst: async () => ({ ...row }) },
    audit_logs: { create: async () => ({}) },
    $transaction: async (fn: Function) => {
      const previous = { ...row };
      try { return await fn(tx); }
      catch (error) { Object.assign(row, previous); throw error; }
    },
  };
  const source = fs.readFileSync(new URL('../../modules/attendance/controllers/time-request.controller.ts', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports: {}, Date, require: (name: string) => {
      if (name === 'express') return { Router: () => ({ use() {}, get(path: string, fn: Function) { routes.set(`GET ${path}`, fn); }, post(path: string, fn: Function) { routes.set(`POST ${path}`, fn); }, put() {}, delete() {} }) };
      if (name === 'zod') return require('zod');
      if (name.includes('approval-module-actions')) return { applyApprovalDecisionToModule: async () => { throw Error('approval flow not expected'); } };
      if (name.includes('attendance-leave-calendar')) return { attachLeaveToRecords: async (rows: unknown[]) => ({ rows: rows.map(row => ({ ...(row as object), leave: null })) }), loadHolidayDates: async () => new Set<string>() };
      if (name.includes('approval-flow.service')) return { findRequestApproval: async () => null, prepareRequestApproval: async () => null };
      if (name.includes('database')) return { prisma };
      if (name.includes('time-request-attendance')) return { syncTimeRequestAttendance: async (client: unknown) => { assert.equal(client, tx); if (failSync) throw Error('Attendance write failed'); syncCount++; } };
      if (name.includes('self-attendance-context') || name.includes('time-request-calculation')) return {};
      if (name.includes('auth.middleware')) return { authenticate() {} };
      if (name.includes('module-access')) return { getModuleAccess: async () => ({ global: true, employeeId: null }), assertRecordAccess() { if (denied) throw Error('Access denied'); } };
      if (name.includes('http-error')) return { ConflictError: Error, ForbiddenError: Error, NotFoundError: Error, ValidationError: Error };
      throw Error(`Unexpected dependency: ${name}`);
    },
  });
  return {
    row, fail: () => { failSync = true; }, recover: () => { failSync = false; }, loseRace: () => { loseDecisionRace = true; }, syncCount: () => syncCount,
    call: async (path = '/:id/attachment', body = {}) => {
      let error: Error | undefined;
      let response: any;
      await routes.get(`POST ${path}`)!({ params: { id }, body, user: { email: 'review@example.test' } }, { json(value: any) { response = value; } }, (value: Error) => { error = value; });
      return { error, response };
    },
  };
}

const attachment = { attachment_url: 'https://files.example.test/time-requests/scan.pdf', attachment_name: 'scan.pdf' };
test('attachment saves without changing request status or syncing attendance', async () => {
  const f = fixture(); const result = await f.call(undefined, attachment);
  assert.equal(result.error, undefined);
  assert.equal(result.response.data.attachment_name, 'scan.pdf');
  assert.equal(result.response.data.status, 'pending');
  assert.equal(f.syncCount(), 0);
});
test('attachment update enforces access', async () => {
  const f = fixture(true);
  assert.match((await f.call(undefined, attachment)).error!.message, /Access denied/);
});
test('attachment update rejects invalid links and attempts to alter status', async () => {
  for (const body of [{ ...attachment, attachment_url: 'javascript:alert(1)' }, { ...attachment, status: 'approved' }, { ...attachment, attachment_name: '' }]) {
    const f = fixture(); assert.match((await f.call(undefined, body)).error!.message, /Invalid attachment/);
  }
});
test('attachment cannot be saved after deletion', async () => {
  const f = fixture(); f.loseRace();
  assert.match((await f.call(undefined, attachment)).error!.message, /deleted/);
});
