import type { Prisma } from '@prisma/client';
import { moduleLabels, moduleSchema } from './approval-policy.js';

/** Legacy setting keys are reserved so clients cannot recreate them through System Settings. */
export const approvalModuleKeyPrefix = 'approval_flow_module:';
export const approvalModuleStorageLock = 'approval_module_storage';

/** Module codes the database constraints accept, read from the check constraints on the approval tables. */
export async function loadDatabaseAcceptedModules(db: Prisma.TransactionClient) {
  const constraints = await db.$queryRaw<{ definition: string }[]>`
    SELECT pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE conname IN ('approval_flow_assignments_module_check', 'approval_instances_module_check')
      AND conrelid IN (to_regclass('public.approval_flow_assignments'), to_regclass('public.approval_instances'))
  `;
  // Older migrations enumerate accepted module codes. The replacement checks their format instead.
  const allowlists = constraints.filter(({ definition }) => !definition.includes(' ~ '))
    .map(({ definition }) => new Set([...definition.matchAll(/'([a-z][a-z0-9_]*)'/g)].map(match => match[1])));
  return new Set(moduleSchema.options.filter(code => allowlists.every(allowlist => allowlist.has(code))));
}

/** Storage for connected modules: the `approval_modules` table when it exists, otherwise the older `system_settings` rows. */
export async function getApprovalModuleStore(db: Prisma.TransactionClient) {
  const [schema] = await db.$queryRaw<{ dedicated: boolean }[]>`
    SELECT to_regclass('public.approval_modules') IS NOT NULL AS dedicated
  `;

  if (schema?.dedicated) {
    return {
      list: () => db.approval_modules.findMany({
        where: { is_registered: true }, select: { code: true, name: true }, orderBy: { name: 'asc' },
      }),
      save: (code: string, name: string, isRegistered: boolean) => db.approval_modules.upsert({
        where: { code }, create: { code, name, is_registered: isRegistered }, update: { name, is_registered: isRegistered },
      }),
    };
  }

  return {
    async list() {
      const catalog = new Map<string, string>([['time_request', moduleLabels.time_request], ['leave', moduleLabels.leave]]);
      const entries = await db.system_settings.findMany({
        where: { key: { startsWith: approvalModuleKeyPrefix } }, select: { key: true, value: true },
      });
      for (const { key, value } of entries) {
        const code = key.slice(approvalModuleKeyPrefix.length);
        if (!/^[a-z][a-z0-9_]{0,59}$/.test(code)) continue;
        if (value === null) catalog.delete(code);
        else if (value) catalog.set(code, value);
      }
      return [...catalog].map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name));
    },
    save(code: string, name: string, isRegistered: boolean) {
      const key = approvalModuleKeyPrefix + code;
      const value = isRegistered ? name : null;
      return db.system_settings.upsert({
        where: { key }, create: { key, value, type: 'string' }, update: { value, updated_at: new Date() },
      });
    },
  };
}
