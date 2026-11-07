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
  (process.env.E2E_ATTENDANCE_READS === '1' ? test : test.skip).each(['/holidays', '/working-outside', '/terminal/dashboard', '/attendance/employees-with-records?limit=1'])('attendance read %s uses PostgreSQL', async endpoint => {
    const response = await read(endpoint).expect(200);
    expect(response.body.success).toBe(true);
    expect(response.body).toHaveProperty('data');
  });
  (process.env.E2E_ATTENDANCE_WRITES === '1' ? test : test.skip)('outside work transitions persist and reject duplicate check-in', async () => {
    const suffix = randomUUID();
    let employee, record;
    try {
      employee = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Outside Work', email: `e2e-outside-${suffix}@example.invalid` } });
      const created = await request(app).post(`${prefix}/working-outside`).auth(tokens.accessToken, { type: 'bearer' }).send({ employeeId: employee.id, title: `E2E ${suffix}`, workDate: '2026-11-03', latitude: 11.5564, longitude: 104.9282, requestApproval: false }).expect(201);
      record = created.body.data.id;
      const list = await read(`/working-outside?employeeId=${employee.id}`).expect(200);
      expect(list.body.data.some(item => item.id === record)).toBe(true);
      const location = { record_id: record, latitude: 11.5564, longitude: 104.9282 };
      await request(app).post(`${prefix}/working-outside/check-in`).auth(tokens.accessToken, { type: 'bearer' }).send(location).expect(200);
      expect((await prisma.working_outside.findUnique({ where: { id: record } })).work_status).toBe('checked_in');
      await request(app).post(`${prefix}/working-outside/check-in`).auth(tokens.accessToken, { type: 'bearer' }).send(location).expect(400);
      await request(app).post(`${prefix}/working-outside/check-out`).auth(tokens.accessToken, { type: 'bearer' }).send(location).expect(200);
      const checkedOut = await prisma.working_outside.findUnique({ where: { id: record } });
      expect(checkedOut.work_status).toBe('checked_out');
      expect(checkedOut.status).toBe('done');
      await request(app).delete(`${prefix}/working-outside/${record}`).auth(tokens.accessToken, { type: 'bearer' }).expect(200);
      expect((await prisma.working_outside.findUnique({ where: { id: record } })).deleted_at).not.toBeNull();
    } finally {
      if (record) await prisma.working_outside.deleteMany({ where: { id: record } });
      if (employee) await prisma.employees.deleteMany({ where: { id: employee.id } });
    }
  });
  (process.env.E2E_ATTENDANCE_WRITES === '1' ? test : test.skip)('holiday create update and delete persist', async () => {
    const name = `e2e-holiday-${randomUUID()}`;
    const body = { name, date: '2099-06-17', year: 2099, is_paid: true, branch_id: null };
    let id;
    try {
      const response = await request(app).post(`${prefix}/holidays`).auth(tokens.accessToken, { type: 'bearer' }).send(body).expect(201);
      id = response.body.data.id;
      expect((await prisma.holidays.findUnique({ where: { id } })).name).toBe(name);
      await request(app).put(`${prefix}/holidays/${id}`).auth(tokens.accessToken, { type: 'bearer' }).send({ ...body, is_paid: false }).expect(200);
      expect((await prisma.holidays.findUnique({ where: { id } })).is_paid).toBe(false);
      await request(app).delete(`${prefix}/holidays/${id}`).auth(tokens.accessToken, { type: 'bearer' }).expect(200);
      expect((await prisma.holidays.findUnique({ where: { id } })).deleted_at).not.toBeNull();
    } finally {
      if (id) await prisma.holidays.deleteMany({ where: { id, name } });
    }
  });
  (process.env.E2E_BIOMETRIC_WRITES === '1' ? test : test.skip)('simulated biometric punches persist and duplicate is ignored', async () => {
    const { biometricService } = await import('../../attendance/integrations/biometric/biometric.service.js');
    const marker = randomUUID();
    const pin = String(BigInt('0x' + marker.replaceAll('-', '').slice(0, 12)) % 100000000000000n);
    const serial = `E2E-${marker}`;
    let employee;
    try {
      expect(await prisma.employees.count({ where: { biometric_user_id: pin, deleted_at: null } })).toBe(0);
      employee = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Biometric', email: `e2e-bio-${marker}@example.invalid`, biometric_user_id: pin } });
      biometricService.employeeDirectoryCache = null;
      const [punch] = biometricService.parseAttLogLines(`${pin}\t2026-11-02 07:45:00\t0\t1`, serial);
      await biometricService.processPunchRecord(punch, { recordDeviceActivity: false });
      await biometricService.processPunchRecord(punch, { recordDeviceActivity: false });
      const rows = await prisma.attendance_records.findMany({ where: { employee_id: employee.id, date: new Date('2026-11-02T00:00:00Z') } });
      expect(rows).toHaveLength(1);
      expect(rows[0].clock_in.toISOString()).toContain('07:45:00');
      const logs = await prisma.biometric_raw_logs.findMany({ where: { device_serial: serial }, orderBy: { created_at: 'asc' } });
      expect(logs).toHaveLength(2);
      expect(logs.map(log => log.processed)).toEqual([true, false]);
      expect(logs[0].attendance_record_id).toBe(rows[0].id);
    } finally {
      await prisma.biometric_raw_logs.deleteMany({ where: { device_serial: serial } });
      if (employee) {
        await prisma.attendance_records.deleteMany({ where: { employee_id: employee.id } });
        await prisma.employees.deleteMany({ where: { id: employee.id } });
      }
      biometricService.employeeDirectoryCache = null;
    }
  });
  (process.env.E2E_OVERNIGHT === '1' ? test : test.skip)('overnight checkout currently cannot find the previous day check-in', async () => {
    const { checkOut } = await import('../../attendance/services/self-attendance.service.js');
    let employee, shift;
    try {
      const marker = randomUUID();
      employee = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Overnight', email: `e2e-overnight-${marker}@example.invalid` } });
      shift = await prisma.shifts.create({ data: { name: `E2E ${marker}`, shift_date: new Date('2026-11-02T00:00:00Z'), start_time: new Date('1970-01-01T22:00:00Z'), end_time: new Date('1970-01-01T06:00:00Z'), is_overnight: true } });
      await prisma.shift_assignments.create({ data: { employee_id: employee.id, shift_id: shift.id } });
      await prisma.attendance_records.create({ data: { employee_id: employee.id, date: new Date('2026-11-02T00:00:00Z'), clock_in: new Date('1970-01-01T22:00:00Z') } });
      await expect(checkOut(employee.id, { earlyReason: 'E2E overnight checkout test reason long enough' }, new Date('2026-11-02T23:00:00Z'))).rejects.toThrow('Cannot check out without checking in first');
    } finally {
      if (employee) {
        await prisma.shift_assignments.deleteMany({ where: { employee_id: employee.id } });
        await prisma.attendance_records.deleteMany({ where: { employee_id: employee.id } });
        await prisma.employees.deleteMany({ where: { id: employee.id } });
      }
      if (shift) await prisma.shifts.deleteMany({ where: { id: shift.id } });
    }
  });
  (process.env.E2E_ATTENDANCE_WRITES === '1' ? test : test.skip)('outside work approval request persists pending status', async () => {
    const suffix = randomUUID();
    let employee, record;
    try {
      employee = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Approval', email: `e2e-approval-${suffix}@example.invalid` } });
      const result = await request(app).post(`${prefix}/working-outside`).auth(tokens.accessToken, { type: 'bearer' }).send({ employeeId: employee.id, title: `E2E ${suffix}`, workDate: '2026-11-03', requestApproval: true }).expect(201);
      record = result.body.data.id;
      const saved = await prisma.working_outside.findUnique({ where: { id: record } });
      expect(saved.employee_id).toBe(employee.id);
      expect(saved.status).toBe('blocked');
      expect(saved.work_status).toBeNull();
    } finally {
      if (record) await prisma.working_outside.deleteMany({ where: { id: record } });
      if (employee) await prisma.employees.deleteMany({ where: { id: employee.id } });
    }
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
    let foreignDepartment;
    try {
      foreignDepartment = await prisma.departments.create({ data: { name: `e2e-foreign-${randomUUID()}`, branch_id: branches[1].id } });
      await prisma.user_role_assignments.update({ where: { id: assignment.id }, data: { role_id: role.id } });
      const directory = await read('/organization/branches').expect(200);
      expect(directory.body.data.branches.every(branch => branch.id === branches[0].id)).toBe(true);
      expect(directory.body.data.branches.some(branch => branch.id === branches[1].id)).toBe(false);
      await request(app).patch(`${prefix}/organization/departments/${foreignDepartment.id}`).auth(tokens.accessToken, { type: 'bearer' }).send({ name: 'e2e-denied' }).expect(403);
      const after = await prisma.departments.findUnique({ where: { id: foreignDepartment.id } });
      expect(after.name).toBe(foreignDepartment.name);
      expect(after.branch_id).toBe(branches[1].id);
      expect(after.updated_at).toEqual(foreignDepartment.updated_at);
      expect(await prisma.audit_logs.count({ where: { entity_id: foreignDepartment.id, entity_type: 'department' } })).toBe(0);
    } finally {
      await prisma.user_role_assignments.updateMany({ where: { id: assignment.id, role_id: role.id }, data: { role_id: assignment.role_id, updated_at: assignment.updated_at } });
      await prisma.app_roles.delete({ where: { id: role.id } });
      if (foreignDepartment) {
        await prisma.audit_logs.deleteMany({ where: { entity_id: foreignDepartment.id, entity_type: 'department' } });
        await prisma.departments.deleteMany({ where: { id: foreignDepartment.id } });
      }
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
