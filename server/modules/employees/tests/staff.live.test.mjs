import { beforeAll, afterAll, describe, test, expect } from '@jest/globals';
import request from 'supertest';
import { createTestApp } from '../../auth/tests/support/http-harness.mjs';

if (!process.env.E2E_STAFF_LOGIN || !process.env.E2E_STAFF_PASSWORD) {
  throw new Error('Provide E2E_STAFF_LOGIN (email or phone) and E2E_STAFF_PASSWORD.');
}
process.env.NODE_ENV = 'test';
process.env.WEB_ROOT = '__jest_no_frontend__';
const app = await createTestApp();
const { prisma } = await import('../../../config/database.js');
const { tokenService } = await import('../../auth/services/token.service.js');
const refreshTokens = new Set();

async function login(prefix) {
  const response = await request(app).post(`${prefix}/auth/login`).send({
    email: process.env.E2E_STAFF_LOGIN, password: process.env.E2E_STAFF_PASSWORD,
  });
  if (response.body.data?.refreshToken) refreshTokens.add(response.body.data.refreshToken);
  expect(response.status).toBe(200);
  expect(response.body.success).toBe(true);
  return response.body.data;
}
afterAll(async () => {
  try { for (const token of refreshTokens) await tokenService.revokeSessionByRefreshToken(token); }
  finally { await prisma.$disconnect(); }
});

describe.each(['/api', '/api/v1'])('%s real PostgreSQL employee-account permissions', prefix => {
  let tokens;
  beforeAll(async () => { tokens = await login(prefix); });
  const read = endpoint => request(app).get(prefix + endpoint).auth(tokens.accessToken, { type: 'bearer' });

  test('phone login produces an active session and authenticated identity', async () => {
    const profile = await read('/auth/me').expect(200);
    expect(profile.body.data.id).toBe(tokens.user.id);
    const claims = await tokenService.verifyAccessToken(tokens.accessToken);
    expect(claims).not.toBeNull();
    expect(await tokenService.isSessionActive(claims.sid, claims.sub)).toBe(true);
  });
  test('own employee record is linked and readable', async () => {
    const own = await read('/employees/me').expect(200);
    expect(own.body.data).not.toBeNull();
    expect(own.body.data.id).toEqual(expect.any(String));
    const detail = await read(`/employees/${own.body.data.id}`).expect(200);
    expect(detail.body.data.id).toBe(own.body.data.id);
  });
  test('peer directory projection hides pay, identity and bank information', async () => {
    const response = await read('/employees?page=1&limit=10').expect(200);
    expect(Array.isArray(response.body.data)).toBe(true);
    const own = await read('/employees/me').expect(200);
    const peers = response.body.data.filter(row => row.id !== own.body.data?.id);
    expect(peers.length).toBeGreaterThan(0);
    for (const row of peers) {
      for (const field of ['basic_salary', 'bank_accounts', 'national_id_number', 'date_of_birth', 'phone']) expect(row).not.toHaveProperty(field);
    }
  });
  test.each(['/auth/admin/app-roles', '/auth/admin/assignments', '/auth/admin/password-reset-requests', '/auth/admin/users'])('%s denies employee account access', async endpoint => {
    const response = await read(endpoint).expect(403);
    expect(response.body.success).toBe(false);
  });
  test.each(['/employees/directory', '/employees/settings', '/employees/field-settings', '/employees/rate-items'])('%s requires management permissions', async endpoint => {
    const response = await read(endpoint).expect(403);
    expect(response.body.success).toBe(false);
  });
  test('protected employee fields are rejected before any write', async () => {
    const own = await read('/employees/me').expect(200);
    expect(own.body.data).not.toBeNull();
    await request(app).patch(`${prefix}/employees/${own.body.data.id}`).auth(tokens.accessToken, { type: 'bearer' }).send({ id: own.body.data.id }).expect(400);
  });
  test('a separate employee session rotates and is revoked by logout', async () => {
    const session = await login(prefix);
    const rotated = await request(app).post(`${prefix}/auth/refresh`).send({ refreshToken: session.refreshToken }).expect(200);
    refreshTokens.add(rotated.body.data.refreshToken);
    expect(rotated.body.data.refreshToken).not.toBe(session.refreshToken);
    await request(app).post(`${prefix}/auth/refresh`).send({ refreshToken: session.refreshToken }).expect(401);
    await request(app).get(`${prefix}/auth/me`).auth(rotated.body.data.accessToken, { type: 'bearer' }).expect(200);
    await request(app).post(`${prefix}/auth/logout`).send({ refreshToken: rotated.body.data.refreshToken }).expect(200);
    await request(app).get(`${prefix}/auth/me`).auth(rotated.body.data.accessToken, { type: 'bearer' }).expect(401);
    await request(app).post(`${prefix}/auth/refresh`).send({ refreshToken: rotated.body.data.refreshToken }).expect(401);
  });
});
