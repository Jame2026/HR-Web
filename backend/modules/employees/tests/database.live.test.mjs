import { registerOrganizationScenarios } from './database-live-organization-scenarios.mjs';
import { registerAttendanceScenarios } from './database-live-attendance-scenarios.mjs';
import { registerLeaveScenarios } from './database-live-leave-scenarios.mjs';
import { beforeAll, afterAll, describe, test, expect, jest } from '@jest/globals';
import request from 'supertest';
import { createTestApp } from '../../auth/tests/support/http-harness.mjs';

// This explicitly selected suite uses the real database from server/.env.
// It reads employee/role records and creates/revokes only normal auth sessions.
// No account passwords, employee records, settings or role assignments are edited.
if (!process.env.E2E_LOGIN_EMAIL || !process.env.E2E_LOGIN_PASSWORD) {
  throw new Error('Provide E2E_LOGIN_EMAIL and E2E_LOGIN_PASSWORD for the authorized testing account.');
}
process.env.NODE_ENV = 'test';
process.env.WEB_ROOT = '__jest_no_frontend__';
if (process.env.E2E_LEAVE_HTTP === '1') {
  jest.unstable_mockModule('../../leave/services/leave-decision-notifier.js', () => ({ recordLeaveDecisionSideEffects: jest.fn().mockResolvedValue(undefined) }));
}
const app = await createTestApp();
const { prisma } = await import('../../../config/database.js');
const { tokenService } = await import('../../auth/services/token.service.js');
const refreshTokens = new Set();

async function login(prefix) {
  const response = await request(app).post(`${prefix}/auth/login`).send({
    email: process.env.E2E_LOGIN_EMAIL,
    password: process.env.E2E_LOGIN_PASSWORD,
  });
  if (response.body.data?.refreshToken) refreshTokens.add(response.body.data.refreshToken);
  expect(response.status).toBe(200);
  expect(response.body.success).toBe(true);
  expect(response.body.data.accessToken).toEqual(expect.any(String));
  return response.body.data;
}

afterAll(async () => {
  try {
    for (const token of refreshTokens) await tokenService.revokeSessionByRefreshToken(token);
  } finally {
    await prisma.$disconnect();
  }
});

describe.each(['/api', '/api/v1'])('%s real PostgreSQL auth/employee reads', prefix => {
  let tokens;
  beforeAll(async () => { tokens = await login(prefix); });
  const read = path => request(app).get(`${prefix}${path}`).auth(tokens.accessToken, { type: 'bearer' });

  test('login creates a real persisted session and authenticated profile', async () => {
    const response = await read('/auth/me').expect(200);
    expect(response.body).toMatchObject({ success: true, data: { email: process.env.E2E_LOGIN_EMAIL } });
    const claims = await tokenService.verifyAccessToken(tokens.accessToken);
    expect(claims).not.toBeNull();
    expect(await tokenService.isSessionActive(claims.sid, claims.sub)).toBe(true);
  });
  test('authorized role-management read returns real rows', async () => {
    const response = await read('/auth/admin/app-roles').expect(200);
    expect(Array.isArray(response.body.data)).toBe(true);
  });
  test.each(['/hr/meeting-rooms/rooms', '/hr/meeting-rooms/bookings?from=2026-11-06&to=2026-11-06', '/hr/movements/legacy', '/hr/movements/change-status-types', '/hr/complaints'])('authenticated HR read %s uses the configured database', async endpoint => {
    const response = await read(endpoint).expect(200);
    expect(response.body.success).toBe(true);
    if (endpoint.includes('/bookings?')) {
      expect(response.body.data).toEqual(expect.objectContaining({ rooms: expect.any(Array), bookings: expect.any(Array), training_courses: expect.any(Array) }));
    } else expect(Array.isArray(response.body.data)).toBe(true);
  });
  test.each(['/organization/branches', '/organization/employee-types', '/organization/employee-levels', '/organization/contract-types', '/reference/departments', '/reference/divisions', '/reference/positions'])('authenticated organization read %s uses the configured database', async endpoint => {
    const response = await read(endpoint).expect(200);
    expect(response.body.success).toBe(true);
    expect(response.body).toHaveProperty('data');
  });
  (process.env.E2E_LEAVE_READS === '1' ? test : test.skip).each(['/leaves', '/reference/leave-types/settings', '/reference/leave-type-policies', '/reference/leave-entitlement-rules'])('leave read %s uses PostgreSQL', async endpoint => {
    const response = await read(endpoint).expect(200);
    expect(response.body.success).toBe(true);
    expect(response.body).toHaveProperty('data');
  });
  registerLeaveScenarios({ app, prisma, prefix, read, tokenService, refreshTokens, get tokens() { return tokens; } });
  registerAttendanceScenarios({ app, prisma, prefix, read, tokenService, refreshTokens, get tokens() { return tokens; } });
  registerOrganizationScenarios({ app, prisma, prefix, read, tokenService, refreshTokens, get tokens() { return tokens; } });
  test('employee pagination and individual record reads use real Prisma queries', async () => {
    const response = await read('/employees?page=1&limit=1').expect(200);
    expect(response.body.pagination).toMatchObject({ page: 1, limit: 1, total: expect.any(Number) });
    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBeLessThanOrEqual(1);
    if (response.body.data.length) {
      const id = response.body.data[0].id;
      const record = await read(`/employees/${id}`).expect(200);
      expect(record.body.data.id).toBe(id);
    }
  });
  test('directory search executes against PostgreSQL', async () => {
    const response = await read(`/employees/directory?search=jest-${randomUUID()}`).expect(200);
    expect(response.body.data).toEqual([]);
  });
  test('current employee identity lookup succeeds', async () => {
    // /me/profile-data can synchronize candidate links; use the identity reader here.
    const response = await read('/employees/me').expect(200);
    expect(response.body.success).toBe(true);
    expect(response.body).toHaveProperty('data');
    if (response.body.data) expect(response.body.data.email).toBe(process.env.E2E_LOGIN_EMAIL);
  });
  test.each(['/employees/settings', '/employees/field-settings', '/employees/rate-items'])('%s reads real configuration', async endpoint => {
    const response = await read(endpoint).expect(200);
    expect(response.body.success).toBe(true);
    expect(response.body).toHaveProperty('data');
  });
  test.each(['/employees', '/employees/directory', '/employees/settings', '/employees/rate-items'])('%s rejects unauthenticated requests', async endpoint => {
    await request(app).get(prefix + endpoint).expect(401);
  });
  test('malformed employee creation is rejected before persistence', async () => {
    await request(app).post(`${prefix}/employees`).auth(tokens.accessToken, { type: 'bearer' }).send({}).expect(400);
  });
  test('protected employee fields are rejected before persistence', async () => {
    await request(app).patch(`${prefix}/employees/${randomUUID()}`).auth(tokens.accessToken, { type: 'bearer' }).send({ id: randomUUID() }).expect(400);
  });
  test('unknown refresh tokens are rejected by the database lookup', async () => {
    await request(app).post(`${prefix}/auth/refresh`).send({ refreshToken: randomUUID() }).expect(401);
  });
  test('refresh rotation and logout revoke a separate real session', async () => {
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
