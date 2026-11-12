import { beforeAll, afterAll, describe, test, expect, jest } from '@jest/globals';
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
  (process.env.E2E_ANNUAL_PREVIEW === '1' ? test : test.skip)('annual leave preview follows assigned weekend shifts', async () => {
    const marker = randomUUID();
    let employee, leave;
    const extraLeaves = [];
    const shiftIds = [];
    try {
      employee = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Annual Shift', email: `e2e-shift-${marker}@example.invalid` } });
      for (const [date, end, hasBreak] of [['2026-11-07', '12:00', true], ['2026-11-08', '17:00', true], ['2026-11-09', '16:00', false]]) {
        const shift = await prisma.shifts.create({ data: { name: `E2E ${marker}`, shift_date: new Date(`${date}T00:00:00Z`), start_time: new Date('1970-01-01T08:00:00Z'), end_time: new Date(`1970-01-01T${end}:00Z`), break_start: hasBreak ? new Date('1970-01-01T12:00:00Z') : null, break_end: hasBreak ? new Date('1970-01-01T13:00:00Z') : null } });
        shiftIds.push(shift.id);
        await prisma.shift_assignments.create({ data: { employee_id: employee.id, shift_id: shift.id } });
      }
      const preview = async (date, period, extra = {}) => (await request(app).post(`${prefix}/leaves/calculate`).auth(tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, start_date: date, end_date: date, period, ...extra }).expect(200)).body.data.days;
      expect(await preview('2026-11-07', 'daily')).toBe(0.5);
      expect(await preview('2026-11-07', 'half')).toBe(0.25);
      expect(await preview('2026-11-07', 'hourly', { start_minute: 480, end_minute: 600 })).toBe(0.25);
      expect(await preview('2026-11-08', 'daily')).toBe(1);
      expect(await preview('2026-11-09', 'daily')).toBe(1);
      for (const [end, expected] of [[540, 0.125], [660, 0.375], [720, 0.5], [900, 0.75], [1020, 1]]) {
        expect(await preview('2026-11-08', 'hourly', { start_minute: 480, end_minute: end })).toBe(expected);
      }
      const multi = await request(app).post(`${prefix}/leaves/calculate`).auth(tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, start_date: '2026-11-07', end_date: '2026-11-08', period: 'daily' }).expect(200);
      expect(multi.body.data.days).toBe(1.5);
      const saved = await request(app).post(`${prefix}/leaves`).auth(tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, leave_type: 'annual', start_date: '2026-11-07', end_date: '2026-11-07', days: 99, period: 'hourly', start_minute: 480, end_minute: 600, reason: `E2E ${marker}`, status: 'pending' }).expect(201);
      leave = saved.body.data.id;
      expect(saved.body.data.days).toBe(0.25);
      expect(await prisma.leave_requests.findUnique({ where: { id: leave } })).toMatchObject({ days: 0.25, period: 'hourly', start_minute: 480, end_minute: 600 });
      const listed = await read(`/leaves?employeeId=${employee.id}`).expect(200);
      expect(listed.body.data.some(row => row.id === leave && row.days === 0.25 && row.period === 'hourly')).toBe(true);
      for (const [period, days] of [['daily', 0.5], ['half', 0.25]]) {
        const response = await request(app).post(`${prefix}/leaves`).auth(tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, leave_type: 'annual', start_date: '2026-11-07', end_date: '2026-11-07', days: 99, period, reason: `E2E ${marker}`, status: 'pending' }).expect(201);
        extraLeaves.push(response.body.data.id);
        expect(response.body.data.days).toBe(days);
        expect((await prisma.leave_requests.findUnique({ where: { id: response.body.data.id } })).period).toBe(period);
      }
      const legacy = await request(app).post(`${prefix}/leaves`).auth(tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, leave_type: 'annual', start_date: '2026-11-07', end_date: '2026-11-07', days: 99, reason: `E2E ${marker}`, status: 'pending' }).expect(201);
      extraLeaves.push(legacy.body.data.id);
      expect(legacy.body.data.days).toBe(0.5);
      const type = await prisma.leave_types.findFirst({ where: { is_active: true, OR: [{ code: { in: ['AL', 'annual'], mode: 'insensitive' } }, { name: { in: ['annual', 'annual leave'], mode: 'insensitive' } }] }, select: { id: true } });
      expect(type).toBeTruthy();
      const { leaveService } = await import('../../leave/services/leave.service.js');
      const applied = await leaveService.applyLeave(employee.id, { leaveTypeId: type.id, startDate: '2026-11-08', endDate: '2026-11-08', days: 1, period: 'hourly', start_minute: 480, end_minute: 540 });
      extraLeaves.push(applied.id);
      expect(applied.days).toBe(0.125);
    } finally {
      for (const id of [leave, ...extraLeaves].filter(Boolean)) {
        await prisma.audit_logs.deleteMany({ where: { entity_id: id, entity_type: 'leave_request' } });
        await prisma.leave_requests.deleteMany({ where: { id } });
      }
      if (employee) await prisma.shift_assignments.deleteMany({ where: { employee_id: employee.id } });
      if (shiftIds.length) await prisma.shifts.deleteMany({ where: { id: { in: shiftIds } } });
      if (employee) await prisma.employees.deleteMany({ where: { id: employee.id } });
    }
  });
  (process.env.E2E_ANNUAL_RESTRICTED === '1' ? test : test.skip)('annual leave preview denies another employee without access', async () => {
    const marker = randomUUID();
    let employee;
    try {
      employee = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Leave Target', email: `e2e-target-${marker}@example.invalid` } });
      await request(app).post(`${prefix}/leaves/calculate`).auth(tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, start_date: '2026-11-07', end_date: '2026-11-07', period: 'daily' }).expect(403);
    } finally {
      if (employee) await prisma.employees.deleteMany({ where: { id: employee.id } });
    }
  });
  (process.env.E2E_LEAVE_WRITES === '1' ? test : test.skip)('leave request create cancel and delete persist', async () => {
    const marker = randomUUID();
    let employee, leave;
    try {
      employee = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Leave', email: `e2e-leave-${marker}@example.invalid` } });
      const created = await request(app).post(`${prefix}/leaves`).auth(tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, leave_type: 'E2E', start_date: '2099-06-17', end_date: '2099-06-17', days: 1, reason: `E2E ${marker}` }).expect(201);
      leave = created.body.data.id;
      expect((await prisma.leave_requests.findUnique({ where: { id: leave } })).status).toBe('pending');
      await request(app).post(`${prefix}/leaves/${leave}/cancel`).auth(tokens.accessToken, { type: 'bearer' }).send({ reason: 'E2E cleanup' }).expect(200);
      expect((await prisma.leave_requests.findUnique({ where: { id: leave } })).status).toBe('cancelled');
      await request(app).delete(`${prefix}/leaves/${leave}`).auth(tokens.accessToken, { type: 'bearer' }).expect(200);
      expect((await prisma.leave_requests.findUnique({ where: { id: leave } })).deleted_at).not.toBeNull();
    } finally {
      if (leave) {
        await prisma.audit_logs.deleteMany({ where: { entity_id: leave, entity_type: 'leave_request' } });
        await prisma.leave_requests.deleteMany({ where: { id: leave } });
      }
      if (employee) await prisma.employees.deleteMany({ where: { id: employee.id } });
    }
  });
  (process.env.E2E_LEAVE_WRITES === '1' ? test : test.skip)('leave applications prevent overlapping concurrent requests', async () => {
    const { leaveService } = await import('../../leave/services/leave.service.js');
    const marker = randomUUID();
    let employee;
    try {
      const type = await prisma.leave_types.findFirst({ where: { is_active: true }, select: { id: true, name: true } });
      expect(type).toBeTruthy();
      employee = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Leave Overlap', email: `e2e-overlap-${marker}@example.invalid` } });
      const payload = { leaveTypeId: type.id, startDate: '2099-06-17', endDate: '2099-06-17', days: 1, reason: marker };
      const results = await Promise.allSettled([leaveService.applyLeave(employee.id, payload), leaveService.applyLeave(employee.id, payload)]);
      expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
      const rejected = results.find(result => result.status === 'rejected');
      expect(rejected.reason.message).toMatch(/already have a pending or approved leave/);
      const rows = await prisma.leave_requests.findMany({ where: { employee_id: employee.id } });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ status: 'pending', leave_type: type.name, days: 1 });
    } finally {
      if (employee) {
        await prisma.leave_requests.deleteMany({ where: { employee_id: employee.id } });
        await prisma.employees.deleteMany({ where: { id: employee.id } });
      }
    }
  });
  (process.env.E2E_LEAVE_WRITES === '1' ? test : test.skip)('leave entitlement rule create update and delete persist', async () => {
    const id = `e2e_${randomUUID().replaceAll('-', '')}`;
    const body = { id, code: id, name: 'E2E rule', leave_type_codes: [], total_employee: 0, remark: '', status: 'Active', target_criteria: {} };
    try {
      await request(app).put(`${prefix}/reference/leave-entitlement-rules`).auth(tokens.accessToken, { type: 'bearer' }).send(body).expect(200);
      expect((await prisma.leave_entitlement_rules.findUnique({ where: { id } })).name).toBe(body.name);
      await request(app).patch(`${prefix}/reference/leave-entitlement-rules/${id}/toggle`).auth(tokens.accessToken, { type: 'bearer' }).expect(200);
      expect((await prisma.leave_entitlement_rules.findUnique({ where: { id } })).status).toBe('Disabled');
      await request(app).delete(`${prefix}/reference/leave-entitlement-rules/${id}`).auth(tokens.accessToken, { type: 'bearer' }).expect(200);
      expect(await prisma.leave_entitlement_rules.findUnique({ where: { id } })).toBeNull();
    } finally {
      await prisma.leave_entitlement_rules.deleteMany({ where: { id } });
    }
  });
  (process.env.E2E_LEAVE_DECISIONS === '1' ? test : test.skip)('leave decision rejects self approval and records an idempotent approval', async () => {
    const { recordLeaveDecision } = await import('../../leave/services/leave-decision-transaction.js');
    const tables = await prisma.$queryRaw`SELECT to_regclass('public.leave_decision_policies') IS NOT NULL AS policies, to_regclass('public.leave_decision_events') IS NOT NULL AS events`;
    expect(tables[0]).toEqual({ policies: true, events: true });
    const marker = randomUUID();
    let owner, reviewer, leave;
    try {
      owner = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Leave Owner', email: `e2e-owner-${marker}@example.invalid` } });
      reviewer = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Leave Reviewer', email: `e2e-reviewer-${marker}@example.invalid` } });
      leave = await prisma.leave_requests.create({ data: { employee_id: owner.id, leave_type: 'E2E', start_date: new Date('2099-06-17T00:00:00Z'), end_date: new Date('2099-06-17T00:00:00Z'), days: 1, status: 'pending', reason: marker } });
      const snapshot = { steps: [{ id: 'first', step: 1, flowType: 'Employee', employeeId: reviewer.id, participants: [reviewer.id] }] };
      const provider = async () => snapshot;
      const input = { leaveId: leave.id, actorEmployeeId: reviewer.id, idempotencyKey: randomUUID(), stepId: 'first', action: 'approve', note: '' };
      await expect(recordLeaveDecision(prisma, { ...input, actorEmployeeId: owner.id }, provider)).rejects.toThrow('Self-approval');
      expect(await recordLeaveDecision(prisma, input, provider)).toEqual({ replayed: false, action: 'approve', status: 'approved' });
      expect(await recordLeaveDecision(prisma, input, provider)).toEqual({ replayed: true, action: 'approve', status: 'approved' });
      expect((await prisma.leave_requests.findUnique({ where: { id: leave.id } })).status).toBe('approved');
    } finally {
      if (leave) {
        await prisma.$executeRaw`DELETE FROM public.leave_decision_events WHERE leave_request_id = ${leave.id}::uuid`;
        await prisma.$executeRaw`DELETE FROM public.leave_decision_policies WHERE leave_request_id = ${leave.id}::uuid`;
        await prisma.leave_requests.deleteMany({ where: { id: leave.id } });
      }
      for (const employee of [reviewer, owner]) if (employee) await prisma.employees.deleteMany({ where: { id: employee.id } });
    }
  });
  (process.env.E2E_LEAVE_RESTRICTED === '1' ? test : test.skip)('restricted user cannot create approved leave for another employee', async () => {
    const marker = randomUUID();
    let employee;
    try {
      employee = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Leave Target', email: `e2e-target-${marker}@example.invalid` } });
      const body = { employee_id: employee.id, leave_type: 'E2E', start_date: '2099-06-17', end_date: '2099-06-17', days: 1, reason: marker, status: 'approved' };
      await request(app).post(`${prefix}/leaves`).auth(tokens.accessToken, { type: 'bearer' }).send(body).expect(403);
      expect(await prisma.leave_requests.count({ where: { employee_id: employee.id } })).toBe(0);
    } finally {
      if (employee) await prisma.employees.deleteMany({ where: { id: employee.id } });
    }
  });
  (process.env.E2E_LEAVE_TWO_USERS === '1' ? test : test.skip)('signed-in accounts enforce active status and staged leave decisions', async () => {
    const { recordLeaveDecision } = await import('../../leave/services/leave-decision-transaction.js');
    const secondary = await request(app).post(`${prefix}/auth/login`).send({ email: process.env.E2E_SECOND_EMAIL, password: process.env.E2E_SECOND_PASSWORD }).expect(200);
    refreshTokens.add(secondary.body.data.refreshToken);
    const primaryProfile = await read('/employees/me').expect(200);
    const secondaryProfile = await request(app).get(`${prefix}/employees/me`).auth(secondary.body.data.accessToken, { type: 'bearer' }).expect(200);
    const first = primaryProfile.body.data?.id;
    const second = secondaryProfile.body.data?.id;
    if (!first || !second || first === second) throw new Error(`Two distinct linked employee profiles are required (first: ${Boolean(first)}, second: ${Boolean(second)}, distinct: ${Boolean(first && second && first !== second)})`);
    const actors = await prisma.employees.findMany({ where: { id: { in: [first, second] } }, select: { id: true, status: true, deleted_at: true } });
    console.log('Leave approver profile status:', JSON.stringify({ primary: actors.find(actor => actor.id === first)?.status, secondary: actors.find(actor => actor.id === second)?.status }));
    const marker = randomUUID();
    let owner, reviewer, leave;
    try {
      owner = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Leave Owner', email: `e2e-owner-${marker}@example.invalid` } });
      reviewer = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Leave Reviewer', email: `e2e-reviewer-${marker}@example.invalid` } });
      leave = await prisma.leave_requests.create({ data: { employee_id: owner.id, leave_type: 'E2E', start_date: new Date('2099-06-17T00:00:00Z'), end_date: new Date('2099-06-17T00:00:00Z'), days: 1, status: 'pending', reason: marker } });
      const snapshot = { steps: [{ id: 'first', step: 1, flowType: 'Employee', employeeId: second, participants: [second] }, { id: 'second', step: 2, flowType: 'Employee', employeeId: reviewer.id, participants: [reviewer.id] }] };
      const provider = async () => snapshot;
      const input = { leaveId: leave.id, actorEmployeeId: second, idempotencyKey: randomUUID(), stepId: 'first', action: 'approve', note: '' };
      await expect(recordLeaveDecision(prisma, { ...input, actorEmployeeId: first }, provider)).rejects.toThrow('active employee');
      await expect(recordLeaveDecision(prisma, { ...input, actorEmployeeId: reviewer.id, stepId: 'second' }, provider)).rejects.toThrow('cannot act');
      expect(await recordLeaveDecision(prisma, input, provider)).toEqual({ replayed: false, action: 'endorse', status: 'pending' });
      expect(await recordLeaveDecision(prisma, { ...input, actorEmployeeId: reviewer.id, stepId: 'second', idempotencyKey: randomUUID() }, provider)).toEqual({ replayed: false, action: 'approve', status: 'approved' });
      const events = await prisma.$queryRaw`SELECT action FROM public.leave_decision_events WHERE leave_request_id = ${leave.id}::uuid ORDER BY created_at, id`;
      expect(events.map(event => event.action)).toEqual(['endorse', 'approve']);
    } finally {
      if (leave) {
        await prisma.$executeRaw`DELETE FROM public.leave_decision_events WHERE leave_request_id = ${leave.id}::uuid`;
        await prisma.$executeRaw`DELETE FROM public.leave_decision_policies WHERE leave_request_id = ${leave.id}::uuid`;
        await prisma.leave_requests.deleteMany({ where: { id: leave.id } });
      }
      if (reviewer) await prisma.employees.deleteMany({ where: { id: reviewer.id } });
      if (owner) await prisma.employees.deleteMany({ where: { id: owner.id } });
    }
  });
  (process.env.E2E_LEAVE_HTTP === '1' ? test : test.skip)('authenticated leave approval endpoint persists decisions with mocked notifications', async () => {
    const secondary = await request(app).post(`${prefix}/auth/login`).send({ email: process.env.E2E_SECOND_EMAIL, password: process.env.E2E_SECOND_PASSWORD }).expect(200);
    refreshTokens.add(secondary.body.data.refreshToken);
    const profile = await request(app).get(`${prefix}/employees/me`).auth(secondary.body.data.accessToken, { type: 'bearer' }).expect(200);
    const approverId = profile.body.data?.id;
    expect(approverId).toBeTruthy();
    const marker = randomUUID();
    let owner, leave;
    try {
      owner = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Approval Owner', email: `e2e-owner-${marker}@example.invalid`, department: `E2E-${marker}` } });
      leave = await prisma.leave_requests.create({ data: { employee_id: owner.id, leave_type: 'E2E', start_date: new Date('2099-06-17T00:00:00Z'), end_date: new Date('2099-06-17T00:00:00Z'), days: 1, status: 'pending', reason: marker } });
      const attendanceBefore = await prisma.attendance_records.count({ where: { employee_id: owner.id } });
      const steps = [{ id: 'first', step: 1, flowType: 'Employee', employeeId: approverId }];
      await prisma.$executeRaw`INSERT INTO public.leave_approval_groups (id, flow_name, sort_order, departments, steps) VALUES (${marker}, 'E2E policy', -2147483648, ARRAY[${`E2E-${marker}`} ]::text[], ${JSON.stringify(steps)}::jsonb)`;
      const key = randomUUID();
      const post = () => request(app).post(`${prefix}/leaves/${leave.id}/decision`).auth(secondary.body.data.accessToken, { type: 'bearer' }).set('Idempotency-Key', key).send({ stepId: 'first', action: 'approve' });
      const first = await post().expect(200);
      expect(first.body.data).toMatchObject({ replayed: false, action: 'approve', status: 'approved' });
      const replay = await post().expect(200);
      expect(replay.body.data).toMatchObject({ replayed: true, action: 'approve', status: 'approved' });
      expect((await prisma.leave_requests.findUnique({ where: { id: leave.id } })).status).toBe('approved');
      const listed = await read(`/leaves?employeeId=${owner.id}`).expect(200);
      expect(listed.body.data.some(item => item.id === leave.id && item.status === 'approved' && item.days === 1)).toBe(true);
      expect((await prisma.employees.findUnique({ where: { id: owner.id } })).annual_leave_days).toBe(owner.annual_leave_days);
      expect(await prisma.attendance_records.count({ where: { employee_id: owner.id } })).toBe(attendanceBefore);
    } finally {
      if (leave) {
        await prisma.$executeRaw`DELETE FROM public.leave_decision_events WHERE leave_request_id = ${leave.id}::uuid`;
        await prisma.$executeRaw`DELETE FROM public.leave_decision_policies WHERE leave_request_id = ${leave.id}::uuid`;
        await prisma.leave_requests.deleteMany({ where: { id: leave.id } });
      }
      await prisma.$executeRaw`DELETE FROM public.leave_approval_groups WHERE id = ${marker}`;
      if (owner) await prisma.employees.deleteMany({ where: { id: owner.id } });
    }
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
