import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import type { AddressInfo } from 'node:net';

let where: { OR: Record<string, unknown>[] };
(globalThis as unknown as { prisma: unknown }).prisma = {
  user_role_assignments: { findMany: async (args: { where: typeof where }) => { where = args.where; return []; } },
};
const { createRateLimiter } = await import('../rate-limit.middleware.js');
const { referenceDataService } = await import('../../../modules/reference-tools/reference/services/reference-data.service.js');

test('a forged X-Forwarded-For prefix does not give a caller a new rate limit', async (t) => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(createRateLimiter({ windowMs: 60_000, max: 1 }));
  app.get('/', (_req, res) => { res.json({}); });
  const server = app.listen(0);
  t.after(() => server.close());
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  // The trusted proxy appends the real client address last.
  const call = async (forged: string) => (await fetch(url, { headers: { 'x-forwarded-for': `${forged}, 203.0.113.7` } })).status;
  assert.deepEqual([await call('1.1.1.1'), await call('2.2.2.2')], [200, 429]);
});

test('user id lookup refuses broad search terms', async () => {
  await referenceDataService.resolveUserIds({ email: '%@%', phone: '12', name: '%' });
  assert.deepEqual(where.OR, []);
  await referenceDataService.resolveUserIds({ email: 'a@b.co', phone: '012 345 678', name: 'Sok Dara' });
  assert.deepEqual(where.OR, [
    { email: { equals: 'a@b.co', mode: 'insensitive' } },
    { email: { contains: '012345678' } },
    { display_name: { equals: 'Sok Dara', mode: 'insensitive' } },
  ]);
});
