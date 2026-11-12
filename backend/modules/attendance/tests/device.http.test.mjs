import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';

configureEnvironment('postgresql://unused:unused@127.0.0.1:1/attendance_http_test');
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { biometricService } = await import('../integrations/biometric/biometric.service.js');
const { biometricRepository } = await import('../repositories/biometric.repository.js');
const { attendanceRepository } = await import('../repositories/attendance.repository.js');
const { cacheService } = await import('../../../services/cache.service.js');
beforeEach(() => { jest.restoreAllMocks(); store.reset(); });
afterAll(() => cacheService.clear());

describe.each(['/iclock'])('%s device protocol', prefix => {
  test('handshake preserves the plain-text response', async () => {
    jest.spyOn(biometricService, 'recordDeviceActivity').mockResolvedValue(undefined);
    jest.spyOn(biometricService, 'getConfigResponse').mockReturnValue('GET OPTION FROM:TEST\r\n');
    const response = await request(app).get(`${prefix}/cdata?SN=TEST`).expect(200);
    expect(response.headers['content-type']).toMatch(/^text\/plain/);
    expect(response.text).toBe('GET OPTION FROM:TEST\r\n');
  });
  test('punch callback passes text payload to the parser and acknowledges it', async () => {
    const parse = jest.spyOn(biometricService, 'parseAttLogLines').mockReturnValue([]);
    const response = await request(app).post(`${prefix}/cdata?SN=TEST&table=ATTLOG`).set('Content-Type', 'text/plain').send('123\t2026-11-07 08:00:00\t0\t0').expect(200);
    expect(parse).toHaveBeenCalledWith('123\t2026-11-07 08:00:00\t0\t0', 'TEST');
    expect(response.text).toBe('OK: 0\r\n');
  });
  test('heartbeat and command acknowledgement remain text protocol', async () => {
    const heartbeat = jest.spyOn(biometricService, 'handleHeartbeatAndCommands').mockResolvedValue('OK\r\n');
    const ack = jest.spyOn(biometricService, 'handleCommandAck').mockResolvedValue(undefined);
    expect((await request(app).get(`${prefix}/getrequest?SN=TEST`).expect(200)).text).toBe('OK\r\n');
    expect((await request(app).post(`${prefix}/devicecmd?SN=TEST`).set('Content-Type', 'text/plain').send('ID=1&Return=0').expect(200)).text).toBe('OK\r\n');
    expect(heartbeat).toHaveBeenCalledWith('TEST');
    expect(ack).toHaveBeenCalledWith('TEST', 'ID=1&Return=0');
  });
});

test.each(['/api/iclock', '/api/v1/iclock'])('%s retains the existing unauthenticated response', async prefix => {
  await request(app).get(`${prefix}/cdata?SN=TEST`).expect(401);
  await request(app).post(`${prefix}/cdata?SN=TEST`).set('Content-Type', 'text/plain').send('test').expect(401);
});

test('simulated punches are parsed, processed and duplicate check-in is ignored', async () => {
  const raw = 'PIN=123\tCHECKTIME=2026-11-07 07:45:00\tCHECKTYPE=0\tVERIFYTYPE=1';
  const [punch] = biometricService.parseAttLogLines(raw, 'TEST');
  expect(punch).toEqual({ userId: '123', timestamp: '2026-11-07 07:45:00', punchType: 0, verifyType: 1, deviceSerial: 'TEST' });
  const employee = { id: 'employee-test', first_name: 'Test', last_name: 'User', branch_id: null, default_work_location_id: null, work_locations: null, branches: { is_four_punch_enabled: false }, shifts: null };
  jest.spyOn(biometricService, 'getOrFetchDevice').mockResolvedValue(null);
  jest.spyOn(biometricService, 'getOrFetchEmployees').mockResolvedValue([employee]);
  jest.spyOn(biometricService, 'findEmployeeInMemory').mockReturnValue(employee);
  const find = jest.spyOn(attendanceRepository, 'findTodayRecord').mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'record-test', clock_in: new Date('1970-01-01T07:45:00Z') });
  const upsert = jest.spyOn(attendanceRepository, 'upsertAttendance').mockResolvedValue({ id: 'record-test' });
  const rawLog = jest.spyOn(biometricRepository, 'createRawLog').mockResolvedValue({});
  await biometricService.processPunchRecord(punch, { recordDeviceActivity: false });
  await biometricService.processPunchRecord(punch, { recordDeviceActivity: false });
  expect(find).toHaveBeenCalledTimes(2);
  expect(upsert).toHaveBeenCalledTimes(1);
  expect(rawLog.mock.calls[0][0].processed).toBe(true);
  expect(rawLog.mock.calls[1][0].processed).toBe(false);
});

test('attendance log parser handles both formats and skips incomplete lines', () => {
  const raw = [
    'PIN=123\tCHECKTIME=2026-11-07 07:45:00\tCHECKTYPE=0\tVERIFYTYPE=1',
    '456\t2026-11-07 17:00:00\t1\t2',
    'PIN=789',
    '456\t',
  ].join('\r\n');
  expect(biometricService.parseAttLogLines(raw, 'TEST')).toEqual([
    { userId: '123', timestamp: '2026-11-07 07:45:00', punchType: 0, verifyType: 1, deviceSerial: 'TEST' },
    { userId: '456', timestamp: '2026-11-07 17:00:00', punchType: 1, verifyType: 2, deviceSerial: 'TEST' },
  ]);
});

test('punch processing keeps local timestamps and converts UTC timestamps to Cambodia time', async () => {
  jest.spyOn(biometricService, 'getOrFetchDevice').mockResolvedValue(null);
  jest.spyOn(biometricService, 'getOrFetchEmployees').mockResolvedValue([]);
  const rawLog = jest.spyOn(biometricRepository, 'createRawLog').mockResolvedValue({});
  await biometricService.processPunchRecord({ userId: '123', timestamp: '2026-11-07 08:00:00', deviceSerial: 'TEST' }, { recordDeviceActivity: false });
  await biometricService.processPunchRecord({ userId: '123', timestamp: '2026-11-07T01:00:00.000Z', deviceSerial: 'TEST' }, { recordDeviceActivity: false });
  expect(rawLog).toHaveBeenCalledTimes(2);
  expect(rawLog.mock.calls[0][0].punch_time).toEqual(new Date('2026-11-07T01:00:00.000Z'));
  expect(rawLog.mock.calls[1][0].punch_time).toEqual(new Date('2026-11-07T01:00:00.000Z'));
});
