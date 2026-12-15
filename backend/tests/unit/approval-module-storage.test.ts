import assert from 'node:assert/strict';
import test from 'node:test';
import type { Prisma } from '@prisma/client';
import { getApprovalModuleStore, loadDatabaseAcceptedModules } from '../../modules/approval-flows/approval-module-settings.js';

test('preserves and updates legacy module registrations when the catalog table is missing', async () => {
  const entries = new Map<string, string | null>([
    ['approval_flow_module:leave', null],
    ['approval_flow_module:asset_repair', 'Repair Approval'],
  ]);
  const store = await getApprovalModuleStore({
    $queryRaw: async () => [{ dedicated: false }],
    system_settings: {
      findMany: async () => [...entries].map(([key, value]) => ({ key, value })),
      upsert: async ({ where, update }: { where: { key: string }; update: { value: string | null } }) =>
        entries.set(where.key, update.value),
    },
  } as unknown as Prisma.TransactionClient);
  assert.deepEqual((await store.list()).map(module => module.code), ['asset_repair', 'time_request']);
  await store.save('leave', 'Leave Request', true);
  await store.save('asset_repair', 'Repair Approval', false);
  assert.deepEqual((await store.list()).map(module => module.code), ['leave', 'time_request']);
});

test('uses the dedicated catalog when it exists', async () => {
  const registered = [{ code: 'mission', name: 'Mission' }];
  const store = await getApprovalModuleStore({
    $queryRaw: async () => [{ dedicated: true }],
    approval_modules: { findMany: async () => registered },
  } as unknown as Prisma.TransactionClient);
  assert.deepEqual(await store.list(), registered);
});

test('requires both approval tables to accept a module', async () => {
  const db = (definitions: string[]) => ({
    $queryRaw: async () => definitions.map(definition => ({ definition })),
  }) as unknown as Prisma.TransactionClient;
  const formatCheck = "CHECK ((module ~ '^[a-z][a-z0-9_]{0,59}$'::text))";
  const result = await loadDatabaseAcceptedModules(db([
    formatCheck, "CHECK ((module = ANY (ARRAY['time_request'::text, 'leave'::text])))",
  ]));
  assert.deepEqual([...result], ['time_request', 'leave']);
  assert.ok((await loadDatabaseAcceptedModules(db([formatCheck, formatCheck]))).has('asset_repair'));
});
