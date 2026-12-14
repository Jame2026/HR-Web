import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const id = '11111111-1111-4111-8111-111111111111';

/** Exercise the actual HTTP handlers with isolated authentication and transactional storage. */
function fixture() {
  const routes = new Map<string, Function>();
  const row = { id, employee_id: id, branch_id: null, status: 'pending', date: new Date('2026-12-09'), employees_time_requests_employee_idToemployees: {} };
  let failSync = false;
  let loseDecisionRace = false;
  let syncCount = 0;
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
      if (name === 'express') return { Router: () => ({ use() {}, get(path: string, fn: Function) { routes.set(`GET ${path}`, fn); }, post(path: string, fn: Function) { routes.set(`POST ${path}`, fn); }, delete() {} }) };
      if (name === 'zod') return require('zod');
      if (name.includes('database')) return { prisma };
      if (name.includes('time-request-attendance')) return { syncTimeRequestAttendance: async (client: unknown) => { assert.equal(client, tx); if (failSync) throw Error('Attendance write failed'); syncCount++; } };
      if (name.includes('self-attendance-context') || name.includes('time-request-calculation')) return {};
      if (name.includes('auth.middleware')) return { authenticate() {} };
      if (name.includes('module-access')) return { getModuleAccess: async () => ({ global: true, employeeId: null }), assertRecordAccess() {} };
      if (name.includes('http-error')) return { ConflictError: Error, ForbiddenError: Error, NotFoundError: Error, ValidationError: Error };
      throw Error(`Unexpected dependency: ${name}`);
    },
  });
  return {
    row, fail: () => { failSync = true; }, recover: () => { failSync = false; }, loseRace: () => { loseDecisionRace = true; }, syncCount: () => syncCount,
    call: async (path = '/:id/approve', body = {}) => {
      let error: Error | undefined;
      let response: any;
      await routes.get(`POST ${path}`)!({ params: { id }, body, user: { email: 'review@example.test' } }, { json(value: any) { response = value; } }, (value: Error) => { error = value; });
      return { error, response };
    },
  };
}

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
