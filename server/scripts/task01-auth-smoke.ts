import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { prisma } from '../config/database.js';
import { tokenService } from '../modules/auth/services/token.service.js';
import type { Server } from 'node:http';

// Exercises the real app and configured database. Only login-created sessions
// are revoked; no account, role or configuration records are edited.
const app = createApp();
let server: Server | undefined;
const refreshTokens = new Set<string>();
try {
  server = await new Promise<Server>(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  const address = server.address();
  assert(address && typeof address !== 'string');
  const origin = `http://127.0.0.1:${address.port}`;
  async function request(prefix: string, endpoint: string, body?: unknown, token?: string) {
    const response = await fetch(`${origin}${prefix}/auth${endpoint}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    const result = await response.json() as {
      success: boolean;
      data: { accessToken: string; refreshToken: string; expiresAt: number };
    };
    return { status: response.status, body: result };
  }
  for (const prefix of ['/api', '/api/v1']) {
    for (const endpoint of ['/me', '/admin/app-roles', '/admin/assignments', '/admin/users']) {
      assert.equal((await request(prefix, endpoint)).status, 401);
    }
    assert.equal((await request(prefix, '/me', undefined, 'invalid-token')).status, 401);
    assert.equal((await request(prefix, '/login', {})).status, 400);
    assert.equal((await request(prefix, '/login', { email: 'task01-nonexistent@example.invalid', password: 'invalid-password' })).status, 401);
    assert.equal((await request(prefix, '/refresh', { refreshToken: 'unknown-task01-token' })).status, 401);
    if (process.env.TASK01_LOGIN_EMAIL && process.env.TASK01_LOGIN_PASSWORD) {
      const login = await request(prefix, '/login', { email: process.env.TASK01_LOGIN_EMAIL, password: process.env.TASK01_LOGIN_PASSWORD });
      assert.equal(login.status, 200);
      assert.equal(login.body.success, true);
      const tokens = login.body.data;
      refreshTokens.add(tokens.refreshToken);
      assert.equal((await request(prefix, '/me', undefined, tokens.accessToken)).status, 200);
      assert.equal((await request(prefix, '/admin/app-roles', undefined, tokens.accessToken)).status, 200);
      const rotated = await request(prefix, '/refresh', { refreshToken: tokens.refreshToken });
      assert.equal(rotated.status, 200);
      refreshTokens.add(rotated.body.data.refreshToken);
      assert.equal((await request(prefix, '/refresh', { refreshToken: tokens.refreshToken })).status, 401);
      assert.equal((await request(prefix, '/logout', { refreshToken: rotated.body.data.refreshToken })).status, 200);
      assert.equal((await request(prefix, '/me', undefined, rotated.body.data.accessToken)).status, 401);
      assert.equal((await request(prefix, '/refresh', { refreshToken: rotated.body.data.refreshToken })).status, 401);
      console.log(`PASS ${prefix}: login, profile, admin read, refresh rotation, old-token rejection, logout and revoked-session rejection`);
    } else {
      console.log(`UNVERIFIED ${prefix}: valid login requires TASK01_LOGIN_EMAIL and TASK01_LOGIN_PASSWORD`);
    }
    console.log(`PASS ${prefix}: validation, invalid credentials/token/refresh, unauthenticated protected/admin route rejection`);
  }
} finally {
  for (const token of refreshTokens) await tokenService.revokeSessionByRefreshToken(token);
  if (server) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()));
  await prisma.$disconnect();
}
process.exit(0);
