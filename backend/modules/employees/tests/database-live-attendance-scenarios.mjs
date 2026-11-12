import { test, expect } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';

export function registerAttendanceScenarios(context) {
  const { app, prisma, prefix, read, tokenService, refreshTokens } = context;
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
      const created = await request(app).post(`${prefix}/working-outside`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ employeeId: employee.id, title: `E2E ${suffix}`, workDate: '2026-11-03', latitude: 11.5564, longitude: 104.9282, requestApproval: false }).expect(201);
      record = created.body.data.id;
      const list = await read(`/working-outside?employeeId=${employee.id}`).expect(200);
      expect(list.body.data.some(item => item.id === record)).toBe(true);
      const location = { record_id: record, latitude: 11.5564, longitude: 104.9282 };
      await request(app).post(`${prefix}/working-outside/check-in`).auth(context.tokens.accessToken, { type: 'bearer' }).send(location).expect(200);
      expect((await prisma.working_outside.findUnique({ where: { id: record } })).work_status).toBe('checked_in');
      await request(app).post(`${prefix}/working-outside/check-in`).auth(context.tokens.accessToken, { type: 'bearer' }).send(location).expect(400);
      await request(app).post(`${prefix}/working-outside/check-out`).auth(context.tokens.accessToken, { type: 'bearer' }).send(location).expect(200);
      const checkedOut = await prisma.working_outside.findUnique({ where: { id: record } });
      expect(checkedOut.work_status).toBe('checked_out');
      expect(checkedOut.status).toBe('done');
      await request(app).delete(`${prefix}/working-outside/${record}`).auth(context.tokens.accessToken, { type: 'bearer' }).expect(200);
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
      const response = await request(app).post(`${prefix}/holidays`).auth(context.tokens.accessToken, { type: 'bearer' }).send(body).expect(201);
      id = response.body.data.id;
      expect((await prisma.holidays.findUnique({ where: { id } })).name).toBe(name);
      await request(app).put(`${prefix}/holidays/${id}`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ ...body, is_paid: false }).expect(200);
      expect((await prisma.holidays.findUnique({ where: { id } })).is_paid).toBe(false);
      await request(app).delete(`${prefix}/holidays/${id}`).auth(context.tokens.accessToken, { type: 'bearer' }).expect(200);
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
      const result = await request(app).post(`${prefix}/working-outside`).auth(context.tokens.accessToken, { type: 'bearer' }).send({ employeeId: employee.id, title: `E2E ${suffix}`, workDate: '2026-11-03', requestApproval: true }).expect(201);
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
}
