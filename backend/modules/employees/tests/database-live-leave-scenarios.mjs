import { test, expect } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';

export function registerLeaveScenarios(context) {
  const { app, prisma, prefix, read, refreshTokens } = context;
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
      const preview = async (date, period, extra = {}) => (await request(app).post(`${prefix}/leaves/calculate`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, start_date: date, end_date: date, period, ...extra }).expect(200)).body.data.days;
      expect(await preview('2026-11-07', 'daily')).toBe(0.5);
      expect(await preview('2026-11-07', 'half')).toBe(0.25);
      expect(await preview('2026-11-07', 'hourly', { start_minute: 480, end_minute: 600 })).toBe(0.25);
      expect(await preview('2026-11-08', 'daily')).toBe(1);
      expect(await preview('2026-11-09', 'daily')).toBe(1);
      for (const [end, expected] of [[540, 0.125], [660, 0.375], [720, 0.5], [900, 0.75], [1020, 1]]) {
        expect(await preview('2026-11-08', 'hourly', { start_minute: 480, end_minute: end })).toBe(expected);
      }
      const multi = await request(app).post(`${prefix}/leaves/calculate`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, start_date: '2026-11-07', end_date: '2026-11-08', period: 'daily' }).expect(200);
      expect(multi.body.data.days).toBe(1.5);
      const saved = await request(app).post(`${prefix}/leaves`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, leave_type: 'annual', start_date: '2026-11-07', end_date: '2026-11-07', days: 99, period: 'hourly', start_minute: 480, end_minute: 600, reason: `E2E ${marker}`, status: 'pending' }).expect(201);
      leave = saved.body.data.id;
      expect(saved.body.data.days).toBe(0.25);
      expect(await prisma.leave_requests.findUnique({ where: { id: leave } })).toMatchObject({ days: 0.25, period: 'hourly', start_minute: 480, end_minute: 600 });
      const listed = await read(`/leaves?employeeId=${employee.id}`).expect(200);
      expect(listed.body.data.some(row => row.id === leave && row.days === 0.25 && row.period === 'hourly')).toBe(true);
      for (const [period, days] of [['daily', 0.5], ['half', 0.25]]) {
        const response = await request(app).post(`${prefix}/leaves`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, leave_type: 'annual', start_date: '2026-11-07', end_date: '2026-11-07', days: 99, period, reason: `E2E ${marker}`, status: 'pending' }).expect(201);
        extraLeaves.push(response.body.data.id);
        expect(response.body.data.days).toBe(days);
        expect((await prisma.leave_requests.findUnique({ where: { id: response.body.data.id } })).period).toBe(period);
      }
      const legacy = await request(app).post(`${prefix}/leaves`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, leave_type: 'annual', start_date: '2026-11-07', end_date: '2026-11-07', days: 99, reason: `E2E ${marker}`, status: 'pending' }).expect(201);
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
      await request(app).post(`${prefix}/leaves/calculate`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, start_date: '2026-11-07', end_date: '2026-11-07', period: 'daily' }).expect(403);
    } finally {
      if (employee) await prisma.employees.deleteMany({ where: { id: employee.id } });
    }
  });
  (process.env.E2E_LEAVE_WRITES === '1' ? test : test.skip)('leave request create cancel and delete persist', async () => {
    const marker = randomUUID();
    let employee, leave;
    try {
      employee = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Leave', email: `e2e-leave-${marker}@example.invalid` } });
      const created = await request(app).post(`${prefix}/leaves`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ employee_id: employee.id, leave_type: 'E2E', start_date: '2099-06-17', end_date: '2099-06-17', days: 1, reason: `E2E ${marker}` }).expect(201);
      leave = created.body.data.id;
      expect((await prisma.leave_requests.findUnique({ where: { id: leave } })).status).toBe('pending');
      await request(app).post(`${prefix}/leaves/${leave}/cancel`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ reason: 'E2E cleanup' }).expect(200);
      expect((await prisma.leave_requests.findUnique({ where: { id: leave } })).status).toBe('cancelled');
      await request(app).delete(`${prefix}/leaves/${leave}`).auth(context.tokens.accessToken, { type: 'bearer' }).expect(200);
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
      await request(app).put(`${prefix}/reference/leave-entitlement-rules`).auth(context.tokens.accessToken, { type: 'bearer' }).send(body).expect(200);
      expect((await prisma.leave_entitlement_rules.findUnique({ where: { id } })).name).toBe(body.name);
      await request(app).patch(`${prefix}/reference/leave-entitlement-rules/${id}/toggle`).auth(context.tokens.accessToken, { type: 'bearer' }).expect(200);
      expect((await prisma.leave_entitlement_rules.findUnique({ where: { id } })).status).toBe('Disabled');
      await request(app).delete(`${prefix}/reference/leave-entitlement-rules/${id}`).auth(context.tokens.accessToken, { type: 'bearer' }).expect(200);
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
      await request(app).post(`${prefix}/leaves`).auth(context.tokens.accessToken, { type: 'bearer' }).send(body).expect(403);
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
      const department = `E2E-${marker}`;
      await prisma.$executeRaw`INSERT INTO public.leave_approval_groups (id, flow_name, sort_order, departments, steps) VALUES (${marker}, 'E2E policy', -2147483648, ARRAY[${department} ]::text[], ${JSON.stringify(steps)}::jsonb)`;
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
}
