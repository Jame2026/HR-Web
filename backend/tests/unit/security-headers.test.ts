import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { securityHeaders } from '../../middleware/security/helmet.middleware.js';

const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..');

function runMiddleware(middleware: (req: any, res: any, next: () => void) => void) {
  const headers = new Map<string, string>();
  const req = { method: 'GET', url: '/working-outside', headers: {}, socket: {} };
  const res = {
    setHeader(name: string, value: string) { headers.set(name.toLowerCase(), String(value)); },
    getHeader(name: string) { return headers.get(name.toLowerCase()); },
    removeHeader(name: string) { headers.delete(name.toLowerCase()); },
  };
  return new Promise<Map<string, string>>((resolve) => {
    middleware(req, res, () => resolve(headers));
  });
}

test('securityHeaders sends strict-origin-when-cross-origin Referrer-Policy instead of no-referrer', async () => {
  const headers = await runMiddleware(securityHeaders);
  assert.equal(headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
});

test('production web headers and CSP allow map embeds, scripts, and origin referrers', () => {
  const helmetSrc = fs.readFileSync(path.join(repoRoot, 'backend/middleware/security/helmet.middleware.ts'), 'utf8');
  const webAppSrc = fs.readFileSync(path.join(repoRoot, 'backend/middleware/web-app.middleware.ts'), 'utf8');
  const frontendServerSrc = fs.readFileSync(path.join(repoRoot, 'docker/frontend-server.mjs'), 'utf8');

  assert.match(helmetSrc, /referrerPolicy:\s*\{\s*policy:\s*'strict-origin-when-cross-origin'\s*\}/);
  assert.match(helmetSrc, /frameSrc:\s*\[[^\]]*'https:\/\/www\.openstreetmap\.org'/);
  assert.match(helmetSrc, /scriptSrc:\s*\[[^\]]*'https:\/\/maps\.googleapis\.com'/);
  assert.match(webAppSrc, /referrerPolicy:\s*\{\s*policy:\s*'strict-origin-when-cross-origin'\s*\}/);
  assert.match(frontendServerSrc, /'Referrer-Policy':\s*'strict-origin-when-cross-origin'/);
});
