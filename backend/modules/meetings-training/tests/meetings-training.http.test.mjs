import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureEnvironment, createTestApp } from '../../auth/tests/support/http-harness.mjs';
import { createStore } from '../../employees/tests/support/store.mjs';
import { cacheService } from '../../../services/cache.service.js';

configureEnvironment('postgresql://127.0.0.1:1/meetings_training_http_test');
const store = createStore();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: store.prisma }));
const app = await createTestApp();
const { tokenService } = await import('../../auth/services/token.service.js');
const branchId = randomUUID();
const employeeId = randomUUID();
const roomId = randomUUID();
const courseId = randomUUID();
let staffToken;

afterAll(() => cacheService.clear());

beforeEach(async () => {
  jest.restoreAllMocks();
  store.reset();
  cacheService.clear();
  const email = 'room-staff@example.invalid';
  store.tables.employees.push({ id: employeeId, email, branch_id: branchId, role: 'STAFF', deleted_at: null });
  store.tables.user_role_assignments.push({
    user_id: employeeId, email, deleted_at: null,
    app_roles: { name: 'staff', branch_id: branchId, is_admin: false, allowed_modules: ['meeting-rooms', 'training'] },
  });
  staffToken = (await tokenService.createSession({ id: employeeId, email })).accessToken;
});

describe.each(['/api', '/api/v1'])('%s meeting rooms and training', prefix => {
  test.each([
    '/meeting-rooms/rooms',
    '/meeting-rooms/bookings',
    '/meeting-rooms/training/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/attendees',
    '/training/rooms',
    '/training/rooms/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/schedule',
  ])('%s remains mounted and requires authentication', async path => {
    await request(app).get(`${prefix}${path}`).expect(401);
  });

  test('training course room booking mutations remain mounted and require authentication', async () => {
    const path = `${prefix}/training/courses/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/room-booking`;
    await request(app).put(path).send({}).expect(401);
    await request(app).delete(path).expect(401);
  });

  test('the /hr meeting room alias remains mounted and requires authentication', async () => {
    await request(app).get(`${prefix}/hr/meeting-rooms/rooms`).expect(401);
  });

  test('room booking rejects an overlapping reservation', async () => {
    store.tables.meeting_rooms.push({ id: roomId, capacity: 20, branch_id: branchId, deleted_at: null });
    store.tables.room_bookings.push({
      id: randomUUID(), room_id: roomId, date: new Date('2026-11-12T00:00:00.000Z'),
      start_time: new Date('1970-01-01T10:00:00.000Z'), end_time: new Date('1970-01-01T11:00:00.000Z'),
      status: 'pending', deleted_at: null,
    });
    await request(app).post(`${prefix}/meeting-rooms/bookings`)
      .auth(staffToken, { type: 'bearer' }).set('Idempotency-Key', randomUUID())
      .send({ room_id: roomId, title: 'Overlapping booking', date: '2026-11-12', start_time: '10:30', end_time: '11:30', attendees_count: 4, special_requirements: null, refreshments: null })
      .expect(409);
    expect(store.tables.room_bookings).toHaveLength(1);
  });

  test('a staff member can cancel their active booking and preserve the reason', async () => {
    const bookingId = randomUUID();
    store.tables.meeting_rooms.push({ id: roomId, branch_id: branchId, deleted_at: null });
    store.tables.room_bookings.push({
      id: bookingId, title: 'Planning session', booked_by: employeeId, room_id: roomId, status: 'pending', deleted_at: null,
      meeting_rooms: { branch_id: branchId },
    });
    const response = await request(app).post(`${prefix}/meeting-rooms/bookings/${bookingId}/cancel`)
      .auth(staffToken, { type: 'bearer' }).send({ reason: 'Schedule changed' }).expect(200);
    expect(response.body.data.status).toBe('cancelled');
    expect(response.body.data.rejection_reason).toBe('Schedule changed');
  });

  test('training attendee lookup returns enrolled employees within the caller branch', async () => {
    const attendeeId = randomUUID();
    store.tables.training_courses.push({ id: courseId, branch_id: branchId, deleted_at: null });
    store.tables.training_enrollments.push({ course_id: courseId, employee_id: attendeeId, status: 'enrolled', deleted_at: null });
    store.tables.employees.push({ id: attendeeId, first_name: 'Toni', last_name: 'Learner', branch_id: branchId, deleted_at: null });
    const response = await request(app).get(`${prefix}/meeting-rooms/training/${courseId}/attendees`)
      .auth(staffToken, { type: 'bearer' }).expect(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({ id: attendeeId, first_name: 'Toni' });
  });
});
