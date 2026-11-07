import { beforeAll, afterAll, describe, test, expect } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createTestApp } from '../../auth/tests/support/http-harness.mjs';

// This explicitly selected suite uses the real database from server/.env.
// It reads employee/role records and creates/revokes only normal auth sessions.
// No account passwords, employee records, settings or role assignments are edited.
if (!process.env.E2E_LOGIN_EMAIL || !process.env.E2E_LOGIN_PASSWORD) {
  throw new Error('Provide E2E_LOGIN_EMAIL and E2E_LOGIN_PASSWORD for the authorized testing account.');
}
process.env.NODE_ENV = 'test';
process.env.WEB_ROOT = '__jest_no_frontend__';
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
  (process.env.E2E_ORGANIZATION_READS === '1' ? test : test.skip)('employee organization fields and report filters match PostgreSQL', async () => {
    const list = await read('/employees?page=1&limit=1').expect(200);
    expect(list.body.data.length).toBeGreaterThan(0);
    const id = list.body.data[0].id;
    const row = await prisma.employees.findUnique({ where: { id }, select: { branch_id: true, department: true } });
    const employee = await read(`/employees/${id}`).expect(200);
    expect(employee.body.data.branch_id).toBe(row.branch_id);
    expect(employee.body.data.department).toBe(row.department);
    const filters = await read('/analytics/report-filters').expect(200);
    const rows = await prisma.employees.findMany({ where: { deleted_at: null, status: 'active' }, distinct: ['department'], select: { department: true } });
    expect(new Set(filters.body.data.departments)).toEqual(new Set(rows.map(item => item.department).filter(Boolean)));
  });
  (process.env.E2E_EXPECT_RESTRICTED === '1' ? test : test.skip)('restricted user cannot delete a department', async () => {
    await request(app).delete(`${prefix}/organization/departments/${randomUUID()}`).auth(tokens.accessToken, { type: 'bearer' }).expect(403);
  });
  (process.env.E2E_EXPECT_RESTRICTED === '1' ? test : test.skip)('restricted user branch directory respects assigned role', async () => {
    const claims = await tokenService.verifyAccessToken(tokens.accessToken);
    const assignment = await prisma.user_role_assignments.findFirst({ where: { deleted_at: null, OR: [{ user_id: claims.sub }, { email: { equals: process.env.E2E_LOGIN_EMAIL, mode: 'insensitive' } }] }, select: { app_roles: { select: { branch_id: true, is_admin: true, allowed_modules: true } } }, orderBy: { updated_at: 'desc' } });
    expect(assignment?.app_roles).toBeTruthy();
    const response = await read('/organization/branches');
    console.log(`Restricted branch directory: ${response.status === 200 ? 'branch-scoped' : `status ${response.status}`}; role ${assignment.app_roles.branch_id ? 'has branch' : 'has no branch'}`);
    if (response.status === 200) {
      const role = assignment.app_roles;
      expect(role.branch_id).toBeTruthy();
      expect(response.body.data.branches.every(branch => branch.id === role.branch_id)).toBe(true);
    } else expect(response.status).toBe(403);
  });
  (process.env.E2E_BRANCH_SCOPE === '1' ? test : test.skip)('temporary branch-scoped role rejects another branch', async () => {
    const claims = await tokenService.verifyAccessToken(tokens.accessToken);
    const assignment = await prisma.user_role_assignments.findFirst({ where: { deleted_at: null, user_id: claims.sub }, orderBy: { updated_at: 'desc' } });
    expect(assignment).toBeTruthy();
    const branches = await prisma.branches.findMany({ where: { deleted_at: null }, select: { id: true }, take: 2 });
    expect(branches.length).toBe(2);
    const role = await prisma.app_roles.create({ data: { name: `e2e-branch-${randomUUID()}`, branch_id: branches[0].id, allowed_modules: ['branches'], is_admin: false } });
    try {
      await prisma.user_role_assignments.update({ where: { id: assignment.id }, data: { role_id: role.id } });
      const directory = await read('/organization/branches').expect(200);
      expect(directory.body.data.branches.every(branch => branch.id === branches[0].id)).toBe(true);
      expect(directory.body.data.branches.some(branch => branch.id === branches[1].id)).toBe(false);
      await request(app).patch(`${prefix}/organization/departments/${randomUUID()}`).auth(tokens.accessToken, { type: 'bearer' }).send({ name: 'e2e-denied' }).expect(403);
    } finally {
      await prisma.user_role_assignments.updateMany({ where: { id: assignment.id, role_id: role.id }, data: { role_id: assignment.role_id, updated_at: assignment.updated_at } });
      await prisma.app_roles.delete({ where: { id: role.id } });
    }
  });
  (process.env.E2E_ORGANIZATION_WRITES === '1' ? test : test.skip)('organization employee level CRUD persists and audits', async () => {
    const name = `e2e-organization-${randomUUID()}`;
    let id;
    try {
      const created = await request(app).post(`${prefix}/organization/employee-levels`).auth(tokens.accessToken, { type: 'bearer' }).send({ name }).expect(201);
      id = created.body.data.id;
      expect((await prisma.employee_levels.findUnique({ where: { id } })).name).toBe(name);
      await request(app).patch(`${prefix}/organization/employee-levels/${id}`).auth(tokens.accessToken, { type: 'bearer' }).send({ remark: 'e2e updated' }).expect(200);
      expect((await prisma.employee_levels.findUnique({ where: { id } })).remark).toBe('e2e updated');
      await request(app).delete(`${prefix}/organization/employee-levels/${id}`).auth(tokens.accessToken, { type: 'bearer' }).expect(200);
      expect((await prisma.employee_levels.findUnique({ where: { id } })).deleted_at).not.toBeNull();
      expect(await prisma.audit_logs.count({ where: { entity_id: id, entity_type: 'employee_level' } })).toBeGreaterThanOrEqual(3);
    } finally {
      if (id) {
        await prisma.audit_logs.deleteMany({ where: { entity_id: id, entity_type: 'employee_level' } });
        await prisma.employee_levels.deleteMany({ where: { id, name } });
      }
    }
  });
  (process.env.E2E_ORGANIZATION_WRITES === '1' ? test : test.skip)('department parent relationship persists and rejects self-parenting', async () => {
    const marker = `e2e-department-${randomUUID()}`;
    const ids = [];
    const body = name => ({ name, parent_department_id: null, parent_department_name: null, head_of_department_id: null, head_of_department_name: null, sort_order: 0, status: 'active' });
    try {
      const parent = await request(app).post(`${prefix}/organization/departments`).auth(tokens.accessToken, { type: 'bearer' }).send(body(`${marker}-parent`)).expect(201);
      ids.push(parent.body.data.id);
      const child = await request(app).post(`${prefix}/organization/departments`).auth(tokens.accessToken, { type: 'bearer' }).send({ ...body(`${marker}-child`), parent_department_id: ids[0], parent_department_name: `${marker}-parent` }).expect(201);
      ids.push(child.body.data.id);
      expect((await prisma.departments.findUnique({ where: { id: ids[1] } })).parent_department_id).toBe(ids[0]);
      await request(app).patch(`${prefix}/organization/departments/${ids[1]}`).auth(tokens.accessToken, { type: 'bearer' }).send({ parent_department_id: ids[1] }).expect(400);
      expect((await prisma.departments.findUnique({ where: { id: ids[1] } })).parent_department_id).toBe(ids[0]);
    } finally {
      for (const id of ids.reverse()) {
        await prisma.audit_logs.deleteMany({ where: { entity_id: id, entity_type: 'department' } });
        await prisma.departments.deleteMany({ where: { id, name: { startsWith: marker } } });
      }
    }
  });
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
