import { describe, test, expect, afterEach } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';

// Shared assertions run against both a mocked database and real PostgreSQL.
// Routes, controllers, guards, password hashing and token services are real.
export function authContract(app, accounts) {
  const issued = new Set();
  let sequence = 0;
  const api = () => request(app);
  const ip = () => `198.18.${Math.floor(sequence / 250)}.${++sequence % 250 + 1}`;
  afterEach(async () => {
    for (const [prefix, refreshToken] of issued) {
      await api().post(`${prefix}/auth/logout`).set('x-forwarded-for', ip()).send({ refreshToken }).expect(200);
    }
    issued.clear();
  });
  async function login(prefix, kind = 'admin') {
    const response = await api().post(`${prefix}/auth/login`).set('x-forwarded-for', ip()).send(accounts[kind]);
    if (response.body.data?.refreshToken) issued.add([prefix, response.body.data.refreshToken]);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ success: true, data: { accessToken: expect.any(String), refreshToken: expect.any(String), expiresAt: expect.any(Number) } });
    return response.body.data;
  }
  describe.each(['/api', '/api/v1'])('%s auth HTTP contract', prefix => {
    test.each(['/me', '/admin/app-roles', '/admin/assignments', '/admin/users'])('%s rejects missing authentication', async endpoint => {
      const res = await api().get(`${prefix}/auth${endpoint}`).expect(401);
      expect(res.body.success).toBe(false);
    });
    test('malformed login returns the validation contract', async () => {
      const res = await api().post(`${prefix}/auth/login`).send({}).expect(400);
      expect(res.body).toMatchObject({ success: false, message: 'Invalid request body payload' });
    });
    test('wrong password is rejected', async () => {
      const res = await api().post(`${prefix}/auth/login`).send({ ...accounts.staff, password: 'definitely-wrong-password' }).expect(401);
      expect(res.body.success).toBe(false);
    });
    test('unknown credentials are rejected', async () => {
      await api().post(`${prefix}/auth/login`).send({ email: `${randomUUID()}@example.invalid`, password: 'wrong-password' }).expect(401);
    });
    test.each(['invalid.jwt.token', ''])('invalid bearer token (%s) is rejected', async token => {
      await api().get(`${prefix}/auth/me`).set('Authorization', `Bearer ${token}`).expect(401);
    });
    test('unknown refresh tokens are rejected', async () => {
      await api().post(`${prefix}/auth/refresh`).send({ refreshToken: randomUUID() }).expect(401);
    });
    test('login, authenticated profile, refresh rotation and logout preserve session rules', async () => {
      const tokens = await login(prefix);
      expect(tokens.user.email).toBe(accounts.admin.email);
      const profile = await api().get(`${prefix}/auth/me`).auth(tokens.accessToken, { type: 'bearer' }).expect(200);
      expect(profile.body.data.email).toBe(accounts.admin.email);
      const rotated = await api().post(`${prefix}/auth/refresh`).send({ refreshToken: tokens.refreshToken }).expect(200);
      issued.add([prefix, rotated.body.data.refreshToken]);
      expect(rotated.body.data.refreshToken).not.toBe(tokens.refreshToken);
      await api().post(`${prefix}/auth/refresh`).send({ refreshToken: tokens.refreshToken }).expect(401);
      await api().get(`${prefix}/auth/me`).auth(rotated.body.data.accessToken, { type: 'bearer' }).expect(200);
      await api().post(`${prefix}/auth/logout`).send({ refreshToken: rotated.body.data.refreshToken }).expect(200);
      await api().get(`${prefix}/auth/me`).auth(rotated.body.data.accessToken, { type: 'bearer' }).expect(401);
      await api().post(`${prefix}/auth/refresh`).send({ refreshToken: rotated.body.data.refreshToken }).expect(401);
    });
    test.each(['/admin/app-roles', '/admin/assignments', '/admin/password-reset-requests', '/admin/users'])('staff cannot access %s', async endpoint => {
      const tokens = await login(prefix, 'staff');
      await api().get(`${prefix}/auth${endpoint}`).auth(tokens.accessToken, { type: 'bearer' }).expect(403);
    });
    test('staff cannot assign a role through the account-management API', async () => {
      const tokens = await login(prefix, 'staff');
      await api().post(`${prefix}/auth/admin/roles`).auth(tokens.accessToken, { type: 'bearer' }).send({ action: 'update_role', roleId: 1, email: accounts.staff.email }).expect(403);
    });
    test.each(['staff', 'branch'])('%s cannot create role definitions', async kind => {
      const tokens = await login(prefix, kind);
      await api().post(`${prefix}/auth/admin/app-roles`).auth(tokens.accessToken, { type: 'bearer' }).send({ name: 'Forbidden role' }).expect(403);
    });
    test.each(['admin', 'branch'])('%s can read role definitions', async kind => {
      const tokens = await login(prefix, kind);
      const res = await api().get(`${prefix}/auth/admin/app-roles`).auth(tokens.accessToken, { type: 'bearer' }).expect(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
    test('five invalid logins trigger the existing credential lockout', async () => {
      const credentials = { email: `${randomUUID()}@example.invalid`, password: 'wrong-password' };
      for (let attempt = 0; attempt < 4; attempt++) await api().post(`${prefix}/auth/login`).set('x-forwarded-for', ip()).send(credentials).expect(401);
      const blocked = await api().post(`${prefix}/auth/login`).set('x-forwarded-for', ip()).send(credentials).expect(429);
      expect(blocked.body.success).toBe(false);
      await api().post(`${prefix}/auth/login`).set('x-forwarded-for', ip()).send(credentials).expect(429);
    });
  });
}
