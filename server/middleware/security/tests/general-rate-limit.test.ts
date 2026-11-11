import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request, Response } from 'express';
import { createGeneralApiLimiter } from '../rate-limit.middleware.js';

const verifyToken = async (token: string) => token.startsWith('valid-') ? { sub: token.slice(6) } : null;

async function call(limiter: ReturnType<typeof createGeneralApiLimiter>, token?: string) {
  let status = 200;
  let passed = false;
  let body: any;
  const headers = new Map<string, unknown>();
  const req = { headers: token ? { authorization: `Bearer ${token}` } : {}, ip: '127.0.0.1', socket: { remoteAddress: '127.0.0.1' } } as Request;
  const res = {
    setHeader: (key: string, value: unknown) => { headers.set(key, value); },
    status: (code: number) => { status = code; return res; },
    json: (value: unknown) => { body = value; return res; },
  } as unknown as Response;
  await limiter(req, res, () => { passed = true; });
  return { status, passed, body, headers };
}

test('signed-in navigation can exceed the former 120-request ceiling', async () => {
  const limiter = createGeneralApiLimiter({ authenticatedMax: 600, verifyToken });
  for (let request = 0; request < 150; request++) assert.equal((await call(limiter, 'valid-staff')).passed, true);
});

test('verified users have independent budgets even behind the same proxy IP', async () => {
  const limiter = createGeneralApiLimiter({ authenticatedMax: 2, anonymousMax: 1, verifyToken });
  assert.equal((await call(limiter, 'valid-one')).passed, true);
  assert.equal((await call(limiter, 'valid-one')).passed, true);
  const blocked = await call(limiter, 'valid-one');
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('Retry-After')) > 0);
  assert.equal((await call(limiter, 'valid-two')).passed, true);
  assert.equal((await call(limiter)).passed, true);
  assert.equal((await call(limiter)).status, 429);
});

test('unverified or changing bearer tokens cannot create authenticated buckets', async () => {
  const limiter = createGeneralApiLimiter({ anonymousMax: 1, verifyToken });
  assert.equal((await call(limiter, 'forged-one')).passed, true);
  assert.equal((await call(limiter, 'forged-two')).status, 429);
  assert.equal((await call(limiter, 'valid-real')).passed, true);
});
