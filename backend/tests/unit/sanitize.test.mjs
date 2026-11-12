import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { sanitizeRequest } from '../../dist/middleware/security/sanitize.middleware.js';

test('sanitizes real Express 5 requests and preserves downstream query scoping', async (t) => {
  const app = express();
  app.use(express.json());
  app.use(sanitizeRequest);
  app.use((req, res) => {
    const query = req.query;
    req.query.branchId = 'assigned-branch';
    assert.equal(req.query, query);
    res.json({ query: req.query, body: req.body });
  });
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;

  // Even an empty query used to throw before reaching a health controller.
  const health = await fetch(`${base}/health/ready`);
  assert.equal(health.status, 200);
  assert.deepEqual((await health.json()).query, { branchId: 'assigned-branch' });

  const search = new URLSearchParams([
    ['name', 'safe\0<script>alert(1)</script>'],
    ['tag', 'one'], ['tag', '<script>bad()</script>two'],
    ['constructor', 'blocked'], ['__proto__', 'blocked'],
  ]);
  const response = await fetch(`${base}/search?${search}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"nested":{"name":"ok<script>bad()</script>","__proto__":{"polluted":true}},"items":["a\\u0000b"]}',
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    query: { name: 'safe', tag: ['one', 'two'], branchId: 'assigned-branch' },
    body: { nested: { name: 'ok' }, items: ['ab'] },
  });
  assert.equal({}.polluted, undefined);
});
