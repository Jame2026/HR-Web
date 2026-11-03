import { Router, type Request } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { trainingRoomDataService } from '../services/training-room-data.service.js';
import { assertRecordAccess, requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { projectEmployee } from '../services/employee-projection.js';
import { authenticate } from '../middleware/auth.middleware.js';

// Mounted under /hr inside the authenticated employee-relations router.
const router = Router();
router.use(authenticate);
const uuid = z.string().uuid();
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
});
const timeOnly = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/);
const syncSchema = z.object({
  room_id: uuid.nullable(), attendees_count: z.number().int().min(1).max(10000).nullable().optional(),
  special_requirements: z.string().max(4000).nullable().optional(), refreshments: z.string().max(4000).nullable().optional(),
}).strict();
const roomInput = z.object({ name: z.string().trim().min(1).max(120), capacity: z.number().int().min(1).max(10000).nullable(),
  floor: z.number().int().min(0).max(200), color: z.string().regex(/^#[0-9a-fA-F]{6}$/), amenities: z.array(z.string().trim().min(1).max(80)).max(50),
  branch_id: uuid.nullable(), image_url: z.string().url().max(2048).nullable() }).strict();
const bookingInput = z.object({ room_id: uuid, title: z.string().trim().min(1).max(200), date: dateOnly,
  start_time: timeOnly, end_time: timeOnly, attendees_count: z.number().int().min(1).max(10000),
  special_requirements: z.string().max(4000).nullable(), refreshments: z.string().max(4000).nullable() }).strict();
const bookingDecision = z.object({ status: z.enum(['approved', 'rejected', 'cancelled']), reason: z.string().trim().max(1000).optional(),
  approved_requirements: z.string().max(4000).optional(), declined_requirements: z.string().max(4000).optional(),
  approved_refreshments: z.string().max(4000).optional(), declined_refreshments: z.string().max(4000).optional(), approval_notes: z.string().max(4000).nullable().optional(),
  synthetic: z.object({ room_id: uuid, date: dateOnly, start_time: timeOnly, end_time: timeOnly, title: z.string().trim().min(1).max(200), attendees_count: z.number().int().min(1).max(10000) }).strict().optional() }).strict();

function minutes(value: string) {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
}
function timeString(value: Date | string) {
  if (value instanceof Date) return value.toISOString().slice(11, 16);
  return value.slice(0, 5);
}
function timeDate(value: string) { return new Date(`1970-01-01T${value.length === 5 ? `${value}:00` : value}.000Z`); }
function bookingTitle(title: string) { return `🎓 Training: ${title}`; }
function bookingAudit(req: Request, id: string, action: string, description: string, branchId: string | null) {
  return {
    module: 'meeting-rooms', entity_type: 'room_booking', entity_id: id, action, description, branch_id: branchId,
    actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff',
  };
}
async function bookingActor(req: Request, tx?: Prisma.TransactionClient) {
  const query: any = req.user?.employeeId
    ? { where: { id: req.user.employeeId, deleted_at: null }, select: { id: true } }
    : { where: { deleted_at: null, OR: [{ id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] }, select: { id: true } };
  const employee = tx ? await tx.employees.findFirst(query) : await trainingRoomDataService.findFirst('employees', query);
  if (!employee) throw new ValidationError('A linked employee account is required');
  return employee;
}
async function canApproveBookings(req: Request) {
  const assignment = await trainingRoomDataService.findFirst('user_role_assignments', {
    where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
    select: { app_roles: { select: { name: true, is_admin: true, meeting_rooms_approve: true, allowed_modules: true } } }, orderBy: { updated_at: 'desc' },
  });
  const role = assignment?.app_roles;
  return Boolean(role && (role.is_admin || role.meeting_rooms_approve || role.allowed_modules.includes('*') || ['Admin', 'Super Admin', 'HR Manager'].includes(role.name)));
}
function timeMinutes(value: string) { return minutes(value); }

router.get('/training/rooms', async (req, res, next) => {
  try {
    const query = z.object({ branchId: uuid.optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid room query', query.error.flatten());
    const access = await requireModuleAccess(req, 'meeting-rooms');
    if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
    const branchId = query.data.branchId || access.branchId;
    const rows = await trainingRoomDataService.findMany('meeting_rooms', {
      where: { deleted_at: null, ...(branchId ? { OR: [{ branch_id: null }, { branch_id: branchId }] } : {}) },
      select: { id: true, name: true, capacity: true, floor: true, color: true, branch_id: true },
      orderBy: { name: 'asc' },
    });
    return res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

// Meeting-room operations endpoints. Keep these separate from the training
// compatibility routes because they require meeting-rooms module access.
router.get('/meeting-rooms/rooms', async (req, res, next) => {
  try {
    const query = z.object({ branchId: uuid.optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid room query', query.error.flatten());
    const access = await requireModuleAccess(req, 'meeting-rooms');
    if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
    const branchId = query.data.branchId || access.branchId;
    const rows = await trainingRoomDataService.findMany('meeting_rooms', {
      where: { deleted_at: null, ...(branchId ? { OR: [{ branch_id: null }, { branch_id: branchId }] } : {}) },
      select: { id: true, name: true, capacity: true, floor: true, color: true, branch_id: true, amenities: true,
        branches: { select: { id: true, name: true } } },
      orderBy: [{ capacity: 'asc' }, { name: 'asc' }],
    });
    const images = rows.length ? await trainingRoomDataService.queryRaw<Array<{ id: string; image_url: string | null }>>`
      SELECT id, image_url FROM public.meeting_rooms WHERE id IN (${Prisma.join(rows.map((row) => Prisma.sql`${row.id}::uuid`))})
    ` : [];
    const imageById = new Map(images.map((row) => [row.id, row.image_url]));
    return res.json({ success: true, data: rows.map((row) => ({ ...row, image_url: imageById.get(row.id) || null })) });
  } catch (error) { next(error); }
});

router.get('/meeting-rooms/bookings', async (req, res, next) => {
  try {
    const query = z.object({ from: dateOnly.optional(), to: dateOnly.optional(), branchId: uuid.optional(), includeDeleted: z.enum(['true', 'false']).optional(), scope: z.enum(['report']).optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid booking query', query.error.flatten());
    if (query.data.from && query.data.to && query.data.from > query.data.to) throw new ValidationError('Booking range is invalid');
    const reportScope = query.data.scope === 'report';
    const includeDeleted = query.data.includeDeleted === 'true';
    if ((includeDeleted || (!query.data.from && !query.data.to)) && !reportScope) throw new ValidationError('Unbounded or deleted booking queries require scope=report');
    const access = await requireModuleAccess(req, reportScope ? 'reports' : 'meeting-rooms');
    if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
    const branchId = query.data.branchId || access.branchId;
    const dateRange = query.data.from || query.data.to ? {
      ...(query.data.from ? { gte: new Date(`${query.data.from}T00:00:00.000Z`) } : {}),
      ...(query.data.to ? { lte: new Date(`${query.data.to}T00:00:00.000Z`) } : {}),
    } : undefined;
    const [rooms, bookings, courses] = await Promise.all([
      trainingRoomDataService.findMany('meeting_rooms', { where: { ...(includeDeleted ? {} : { deleted_at: null }), ...(branchId ? { OR: [{ branch_id: null }, { branch_id: branchId }] } : {}) }, select: { id: true, name: true, floor: true, branch_id: true } }),
      trainingRoomDataService.findMany('room_bookings', {
        where: { ...(includeDeleted ? {} : { deleted_at: null }), ...(dateRange ? { date: dateRange } : {}),
          meeting_rooms: { ...(includeDeleted ? {} : { deleted_at: null }), ...(branchId ? { OR: [{ branch_id: null }, { branch_id: branchId }] } : {}) } },
        select: { id: true, room_id: true, title: true, booked_by: true, date: true, start_time: true, end_time: true, status: true,
          attendees_count: true, special_requirements: true, refreshments: true, approved_requirements: true, declined_requirements: true,
          approved_refreshments: true, declined_refreshments: true, approval_notes: true, approved_by: true, approved_at: true,
          rejection_reason: true, cancelled_by: true, cancelled_at: true, created_at: true, deleted_at: true, deleted_by: true,
          meeting_rooms: { select: { name: true, floor: true } },
          employees_room_bookings_booked_byToemployees: { select: { id: true, first_name: true, last_name: true, department: true, role: true, avatar_url: true, email: true, branch_id: true, branches: { select: { name: true } } } } },
        orderBy: [{ date: 'asc' }, { start_time: 'asc' }],
      }),
      trainingRoomDataService.findMany('training_courses', { where: { deleted_at: null, ...(dateRange ? { scheduled_date: dateRange } : {}),
        ...(branchId ? { OR: [{ branch_id: null }, { branch_id: branchId }] } : {}) },
        select: { id: true, title: true, description: true, category: true, instructor: true, scheduled_date: true, start_time: true, end_time: true, location: true, created_by_name: true, branch_id: true } }),
    ]);
    const data = bookings.map(({ employees_room_bookings_booked_byToemployees, ...booking }) => ({
      ...booking,
      date: booking.date.toISOString().slice(0, 10),
      start_time: booking.start_time.toISOString().slice(11, 19),
      end_time: booking.end_time.toISOString().slice(11, 19),
      created_at: booking.created_at.toISOString(),
      deleted_at: booking.deleted_at?.toISOString() ?? null,
      employees: employees_room_bookings_booked_byToemployees,
    }));
    return res.json({ success: true, data: { rooms, bookings: data, training_courses: courses } });
  } catch (error) { next(error); }
});

router.post('/meeting-rooms/rooms', async (req, res, next) => {
  try {
    const parsed = roomInput.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid meeting room', parsed.error.flatten());
    const access = await requireModuleAccess(req, 'meeting-rooms');
    if (parsed.data.branch_id) assertRecordAccess(access, { branchId: parsed.data.branch_id }, { allowOwn: false });
    const room = await trainingRoomDataService.transaction(async (tx) => {
      const { image_url, ...roomData } = parsed.data;
      const created = await tx.meeting_rooms.create({ data: roomData });
      if (image_url) await tx.$executeRaw`UPDATE public.meeting_rooms SET image_url = ${image_url} WHERE id = ${created.id}::uuid`;
      await tx.audit_logs.create({ data: bookingAudit(req, created.id, 'created', `Created meeting room ${created.name}`, created.branch_id) });
      return created;
    });
    return res.status(201).json({ success: true, data: room });
  } catch (error) { next(error); }
});

router.patch('/meeting-rooms/rooms/:roomId', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.roomId).success) throw new ValidationError('Invalid room ID');
    const parsed = roomInput.partial().strict().safeParse(req.body);
    if (!parsed.success || !Object.keys(parsed.data || {}).length) throw new ValidationError('Invalid meeting room update', parsed.success ? undefined : parsed.error.flatten());
    const access = await requireModuleAccess(req, 'meeting-rooms');
    const existing = await trainingRoomDataService.findFirst('meeting_rooms', { where: { id: req.params.roomId, deleted_at: null }, select: { id: true, branch_id: true } });
    if (!existing) throw new NotFoundError('Meeting room not found');
    assertRecordAccess(access, { branchId: existing.branch_id }, { allowOwn: false });
    if (parsed.data.branch_id !== undefined) assertRecordAccess(access, { branchId: parsed.data.branch_id }, { allowOwn: false });
    const room = await trainingRoomDataService.transaction(async (tx) => {
      const { image_url, ...roomData } = parsed.data;
      const updated = await tx.meeting_rooms.update({ where: { id: existing.id }, data: roomData });
      if (image_url !== undefined) await tx.$executeRaw`UPDATE public.meeting_rooms SET image_url = ${image_url} WHERE id = ${existing.id}::uuid`;
      await tx.audit_logs.create({ data: bookingAudit(req, updated.id, 'updated', `Updated meeting room ${updated.name}`, updated.branch_id) });
      return updated;
    });
    return res.json({ success: true, data: room });
  } catch (error) { next(error); }
});

router.delete('/meeting-rooms/rooms/:roomId', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.roomId).success) throw new ValidationError('Invalid room ID');
    const access = await requireModuleAccess(req, 'meeting-rooms');
    const room = await trainingRoomDataService.findFirst('meeting_rooms', { where: { id: req.params.roomId, deleted_at: null }, select: { id: true, name: true, branch_id: true } });
    if (!room) throw new NotFoundError('Meeting room not found');
    assertRecordAccess(access, { branchId: room.branch_id }, { allowOwn: false });
    await trainingRoomDataService.transaction(async (tx) => {
      await tx.meeting_rooms.update({ where: { id: room.id }, data: { deleted_at: new Date() } });
      await tx.audit_logs.create({ data: bookingAudit(req, room.id, 'deleted', `Removed meeting room ${room.name}`, room.branch_id) });
    });
    return res.json({ success: true, data: { id: room.id } });
  } catch (error) { next(error); }
});

router.post('/meeting-rooms/bookings', async (req, res, next) => {
  try {
    const parsed = bookingInput.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid room booking', parsed.error.flatten());
    const key = z.string().uuid().safeParse(req.get('Idempotency-Key'));
    if (!key.success) throw new ValidationError('A UUID Idempotency-Key header is required');
    if (timeMinutes(parsed.data.end_time) <= timeMinutes(parsed.data.start_time)) throw new ValidationError('End time must be after start time');
    const access = await requireModuleAccess(req, 'meeting-rooms');
    const actor = await bookingActor(req);
    const room = await trainingRoomDataService.findFirst('meeting_rooms', { where: { id: parsed.data.room_id, deleted_at: null }, select: { id: true, capacity: true, branch_id: true } });
    if (!room) throw new NotFoundError('Meeting room not found');
    assertRecordAccess(access, { branchId: room.branch_id }, { allowOwn: false });
    if (room.capacity && parsed.data.attendees_count > room.capacity) throw new ValidationError('Attendee count exceeds room capacity');
    const date = new Date(`${parsed.data.date}T00:00:00.000Z`);
    const requestHash = createHash('sha256').update(JSON.stringify(parsed.data)).digest('hex');
    const booking = await trainingRoomDataService.transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${actor.id}:${key.data}`}, 0))`;
      const previous = await tx.$queryRaw<Array<{ request_hash: string; booking_id: string }>>`
        SELECT request_hash, booking_id FROM public.room_booking_idempotency
        WHERE actor_employee_id = ${actor.id}::uuid AND idempotency_key = ${key.data}::uuid
      `;
      if (previous.length) {
        if (previous[0].request_hash !== requestHash) throw new ConflictError('Idempotency key was already used with a different booking request');
        const existing = await tx.room_bookings.findFirst({ where: { id: previous[0].booking_id, deleted_at: null } });
        if (existing) return existing;
        throw new ConflictError('The original booking request is no longer available');
      }
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${room.id}:${parsed.data.date}`}, 0))`;
      const overlaps = await tx.room_bookings.findMany({ where: { room_id: room.id, date, deleted_at: null, status: { notIn: ['rejected', 'cancelled'] } }, select: { start_time: true, end_time: true } });
      if (overlaps.some((row) => timeMinutes(timeString(row.start_time)) < timeMinutes(parsed.data.end_time) && timeMinutes(timeString(row.end_time)) > timeMinutes(parsed.data.start_time))) {
        throw new ConflictError('Room is already booked during this time');
      }
      const created = await tx.room_bookings.create({ data: { ...parsed.data, start_time: timeDate(parsed.data.start_time), end_time: timeDate(parsed.data.end_time), date, booked_by: actor.id, status: 'pending' } });
      await tx.audit_logs.create({ data: bookingAudit(req, created.id, 'created', `Requested room booking: ${created.title}`, room.branch_id) });
      await tx.$executeRaw`INSERT INTO public.room_booking_idempotency (actor_employee_id, idempotency_key, request_hash, booking_id)
        VALUES (${actor.id}::uuid, ${key.data}::uuid, ${requestHash}, ${created.id}::uuid)`;
      return created;
    }, { timeout: 10000 });
    return res.status(201).json({ success: true, data: booking });
  } catch (error) { next(error); }
});

router.patch('/meeting-rooms/bookings/:bookingId', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.bookingId).success) throw new ValidationError('Invalid booking ID');
    const parsed = bookingInput.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid room booking', parsed.error.flatten());
    if (timeMinutes(parsed.data.end_time) <= timeMinutes(parsed.data.start_time)) throw new ValidationError('End time must be after start time');
    const access = await requireModuleAccess(req, 'meeting-rooms');
    const actor = await bookingActor(req);
    const existing = await trainingRoomDataService.findFirst('room_bookings', { where: { id: req.params.bookingId, deleted_at: null }, select: { id: true, booked_by: true, status: true, room_id: true, meeting_rooms: { select: { branch_id: true } } } });
    if (!existing) throw new NotFoundError('Room booking not found');
    if (existing.booked_by !== actor.id || existing.status !== 'pending') throw new ForbiddenError('Only your pending bookings can be edited');
    assertRecordAccess(access, { branchId: existing.meeting_rooms.branch_id }, { allowOwn: false });
    const room = await trainingRoomDataService.findFirst('meeting_rooms', { where: { id: parsed.data.room_id, deleted_at: null }, select: { id: true, capacity: true, branch_id: true } });
    if (!room) throw new NotFoundError('Meeting room not found');
    assertRecordAccess(access, { branchId: room.branch_id }, { allowOwn: false });
    if (room.capacity && parsed.data.attendees_count > room.capacity) throw new ValidationError('Attendee count exceeds room capacity');
    const date = new Date(`${parsed.data.date}T00:00:00.000Z`);
    const updated = await trainingRoomDataService.transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${room.id}:${parsed.data.date}`}, 0))`;
      const overlaps = await tx.room_bookings.findMany({ where: { room_id: room.id, date, id: { not: existing.id }, deleted_at: null, status: { notIn: ['rejected', 'cancelled'] } }, select: { start_time: true, end_time: true } });
      if (overlaps.some((row) => timeMinutes(timeString(row.start_time)) < timeMinutes(parsed.data.end_time) && timeMinutes(timeString(row.end_time)) > timeMinutes(parsed.data.start_time))) {
        throw new ConflictError('Room is already booked during this time');
      }
      const saved = await tx.room_bookings.update({ where: { id: existing.id }, data: { ...parsed.data, date, start_time: timeDate(parsed.data.start_time), end_time: timeDate(parsed.data.end_time) } });
      await tx.audit_logs.create({ data: bookingAudit(req, saved.id, 'updated', `Updated room booking: ${saved.title}`, room.branch_id) });
      return saved;
    }, { timeout: 10000 });
    return res.json({ success: true, data: updated });
  } catch (error) { next(error); }
});

router.post('/meeting-rooms/bookings/:bookingId/cancel', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.bookingId).success) throw new ValidationError('Invalid booking ID');
    const parsed = z.object({ reason: z.string().trim().max(1000).optional() }).strict().safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid cancellation request', parsed.error.flatten());
    const access = await requireModuleAccess(req, 'meeting-rooms');
    const actor = await bookingActor(req);
    const booking = await trainingRoomDataService.findFirst('room_bookings', { where: { id: req.params.bookingId, deleted_at: null }, select: { id: true, title: true, booked_by: true, status: true, meeting_rooms: { select: { branch_id: true } } } });
    if (!booking) throw new NotFoundError('Room booking not found');
    if (booking.booked_by !== actor.id || ['cancelled', 'rejected'].includes(booking.status)) throw new ForbiddenError('Only your active bookings can be cancelled');
    assertRecordAccess(access, { branchId: booking.meeting_rooms.branch_id }, { allowOwn: false });
    const updated = await trainingRoomDataService.transaction(async (tx) => {
      const result = await tx.room_bookings.updateMany({ where: { id: booking.id, status: booking.status, deleted_at: null }, data: { status: 'cancelled', cancelled_by: actor.id, cancelled_at: new Date(), rejection_reason: parsed.data.reason || 'Cancelled by employee' } });
      if (!result.count) throw new ConflictError('Booking changed; reload and try again');
      await tx.audit_logs.create({ data: bookingAudit(req, booking.id, 'cancelled', `Cancelled room booking: ${booking.title}`, booking.meeting_rooms.branch_id) });
      return tx.room_bookings.findUnique({ where: { id: booking.id } });
    });
    return res.json({ success: true, data: updated });
  } catch (error) { next(error); }
});

router.post('/meeting-rooms/bookings/:bookingId/decision', async (req, res, next) => {
  try {
    const parsed = bookingDecision.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid booking decision', parsed.error.flatten());
    const access = await requireModuleAccess(req, 'meeting-rooms');
    if (!(await canApproveBookings(req))) throw new ForbiddenError('Meeting room approval permission is required');
    const actor = await bookingActor(req);
    let bookingId = req.params.bookingId;
    let branchId: string | null = null;
    let result;
    if (bookingId.startsWith('training-')) {
      const courseId = bookingId.slice('training-'.length);
      if (!uuid.safeParse(courseId).success || !parsed.data.synthetic) throw new ValidationError('Invalid training booking decision');
      const course = await trainingRoomDataService.findFirst('training_courses', { where: { id: courseId, deleted_at: null }, select: { id: true, title: true, branch_id: true } });
      if (!course) throw new NotFoundError('Training course not found');
      const room = await trainingRoomDataService.findFirst('meeting_rooms', { where: { id: parsed.data.synthetic.room_id, deleted_at: null }, select: { id: true, branch_id: true } });
      if (!room) throw new NotFoundError('Meeting room not found');
      if (room.branch_id && course.branch_id && room.branch_id !== course.branch_id) throw new ForbiddenError('Room is outside the training branch');
      branchId = room.branch_id || course.branch_id;
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      if (parsed.data.synthetic.title !== `🎓 Training: ${course.title}`) throw new ValidationError('Training booking details do not match the course');
      const input = parsed.data.synthetic;
      if (timeMinutes(input.end_time) <= timeMinutes(input.start_time)) throw new ValidationError('End time must be after start time');
      result = await trainingRoomDataService.transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${room.id}:${input.date}`}, 0))`;
        const priorTrainingBooking = await tx.room_bookings.findFirst({ where: { room_id: room.id, title: input.title, date: new Date(`${input.date}T00:00:00.000Z`), start_time: timeDate(input.start_time), end_time: timeDate(input.end_time), deleted_at: null } });
        if (priorTrainingBooking) {
          if (priorTrainingBooking.status === parsed.data.status) return priorTrainingBooking;
          throw new ConflictError('A training booking already exists with a different decision');
        }
        const overlaps = await tx.room_bookings.findMany({ where: { room_id: room.id, date: new Date(`${input.date}T00:00:00.000Z`), deleted_at: null, status: { notIn: ['rejected', 'cancelled'] } }, select: { start_time: true, end_time: true } });
        if (overlaps.some((row) => timeMinutes(timeString(row.start_time)) < timeMinutes(input.end_time) && timeMinutes(timeString(row.end_time)) > timeMinutes(input.start_time))) throw new ConflictError('Room is already booked during this time');
        const created = await tx.room_bookings.create({ data: { room_id: room.id, title: input.title, booked_by: actor.id, date: new Date(`${input.date}T00:00:00.000Z`), start_time: timeDate(input.start_time), end_time: timeDate(input.end_time), attendees_count: input.attendees_count, status: parsed.data.status, rejection_reason: parsed.data.reason || null, approved_by: parsed.data.status === 'approved' ? actor.id : null, approved_at: parsed.data.status === 'approved' ? new Date() : null, approved_requirements: parsed.data.approved_requirements, declined_requirements: parsed.data.declined_requirements, approved_refreshments: parsed.data.approved_refreshments, declined_refreshments: parsed.data.declined_refreshments, approval_notes: parsed.data.approval_notes } });
        await tx.audit_logs.create({ data: bookingAudit(req, created.id, parsed.data.status, `${parsed.data.status} training room booking`, branchId) });
        return created;
      }, { timeout: 10000 });
      bookingId = result.id;
    } else {
      if (!uuid.safeParse(bookingId).success || parsed.data.synthetic) throw new ValidationError('Invalid room booking ID');
      const booking = await trainingRoomDataService.findFirst('room_bookings', { where: { id: bookingId, deleted_at: null }, select: { id: true, title: true, status: true, meeting_rooms: { select: { branch_id: true } } } });
      if (!booking) throw new NotFoundError('Room booking not found');
      if (booking.status !== 'pending' && !(booking.status === 'approved' && parsed.data.status === 'cancelled')) throw new ConflictError('Only pending bookings can be reviewed');
      branchId = booking.meeting_rooms.branch_id;
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      result = await trainingRoomDataService.transaction(async (tx) => {
        const update = await tx.room_bookings.updateMany({ where: { id: booking.id, status: booking.status, deleted_at: null }, data: {
          status: parsed.data.status, approved_by: parsed.data.status === 'approved' ? actor.id : null, approved_at: parsed.data.status === 'approved' ? new Date() : null,
          cancelled_by: parsed.data.status === 'cancelled' ? actor.id : null, cancelled_at: parsed.data.status === 'cancelled' ? new Date() : null,
          rejection_reason: parsed.data.reason || null, approved_requirements: parsed.data.approved_requirements, declined_requirements: parsed.data.declined_requirements,
          approved_refreshments: parsed.data.approved_refreshments, declined_refreshments: parsed.data.declined_refreshments, approval_notes: parsed.data.approval_notes,
        } });
        if (!update.count) throw new ConflictError('Booking changed; reload and try again');
        await tx.audit_logs.create({ data: bookingAudit(req, booking.id, parsed.data.status, `${parsed.data.status} room booking: ${booking.title}`, branchId) });
        return tx.room_bookings.findUnique({ where: { id: booking.id } });
      });
    }
    return res.json({ success: true, data: result, booking_id: bookingId });
  } catch (error) { next(error); }
});

router.get('/meeting-rooms/training/:courseId/attendees', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.courseId).success) throw new ValidationError('Invalid course ID');
    const access = await requireModuleAccess(req, 'meeting-rooms');
    const course = await trainingRoomDataService.findFirst('training_courses', { where: { id: req.params.courseId, deleted_at: null }, select: { id: true, branch_id: true } });
    if (!course) throw new NotFoundError('Training course not found');
    assertRecordAccess(access, { branchId: course.branch_id }, { allowOwn: false });
    const enrollments = await trainingRoomDataService.findMany('training_enrollments', { where: { course_id: course.id, deleted_at: null, status: { not: 'dropped' } }, select: { employee_id: true } });
    if (!enrollments.length) return res.json({ success: true, data: [] });
    const employees = await trainingRoomDataService.findMany('employees', { where: { id: { in: enrollments.map((item) => item.employee_id) }, deleted_at: null }, select: { id: true, first_name: true, last_name: true, department: true, branch_id: true } });
    const attendees = employees.filter((employee) => access.global || !access.branchId || employee.branch_id === access.branchId)
      .map((employee) => projectEmployee(employee, false));
    return res.json({ success: true, data: attendees });
  } catch (error) { next(error); }
});

router.get('/training/rooms/:roomId/schedule', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.roomId).success) throw new ValidationError('Invalid room ID');
    const query = z.object({ date: dateOnly, branchId: uuid.optional(), excludeCourseId: uuid.optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid room schedule query', query.error.flatten());
    const access = await requireModuleAccess(req, 'training');
    const room = await trainingRoomDataService.findFirst('meeting_rooms', { where: { id: req.params.roomId, deleted_at: null }, select: { id: true, name: true, branch_id: true } });
    if (!room) throw new NotFoundError('Meeting room not found');
    const scopeBranch = room.branch_id || query.data.branchId || access.branchId;
    if (query.data.branchId && room.branch_id && query.data.branchId !== room.branch_id) throw new NotFoundError('Meeting room not found');
    if (scopeBranch) assertRecordAccess(access, { branchId: scopeBranch }, { allowOwn: false });

    const date = new Date(`${query.data.date}T00:00:00.000Z`);
    const [bookings, courses] = await Promise.all([
      trainingRoomDataService.findMany('room_bookings', {
        where: { room_id: room.id, date, deleted_at: null, status: { notIn: ['rejected', 'cancelled'] } },
        select: { id: true, title: true, start_time: true, end_time: true }, orderBy: { start_time: 'asc' },
      }),
      trainingRoomDataService.findMany('training_courses', {
        where: { deleted_at: null, scheduled_date: date,
          ...(scopeBranch ? { OR: [{ branch_id: null }, { branch_id: scopeBranch }] } : {}),
          ...(query.data.excludeCourseId ? { id: { not: query.data.excludeCourseId } } : {}) },
        select: { id: true, title: true, location: true, start_time: true, end_time: true },
      }),
    ]);
    const result = bookings.map((booking) => ({
      id: booking.id, title: booking.title, start_time: timeString(booking.start_time), end_time: timeString(booking.end_time),
    }));
    const seen = new Set(result.map((item) => `${item.start_time}-${item.end_time}`));
    for (const course of courses) {
      if (!course.location?.toLowerCase().includes(room.name.toLowerCase()) || !course.start_time || !course.end_time) continue;
      const start = course.start_time.slice(0, 5); const end = course.end_time.slice(0, 5);
      const key = `${start}-${end}`;
      if (!seen.has(key)) { result.push({ id: course.id, title: `🎓 Training: ${course.title}`, start_time: start, end_time: end }); seen.add(key); }
    }
    result.sort((a, b) => a.start_time.localeCompare(b.start_time));
    return res.json({ success: true, data: result });
  } catch (error) { next(error); }
});

router.put('/training/courses/:courseId/room-booking', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.courseId).success) throw new ValidationError('Invalid training course ID');
    const parsed = syncSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid training room booking', parsed.error.flatten());
    const access = await requireModuleAccess(req, 'training');
    const course = await trainingRoomDataService.findFirst('training_courses', { where: { id: req.params.courseId, deleted_at: null }, select: { id: true, title: true, branch_id: true, scheduled_date: true, start_time: true, end_time: true } });
    if (!course) throw new NotFoundError('Training course not found');
    assertRecordAccess(access, { branchId: course.branch_id }, { allowOwn: false });
    const title = bookingTitle(course.title);
    const result = await trainingRoomDataService.transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.training_courses WHERE id = ${course.id}::uuid FOR UPDATE`;
      const existing = await tx.room_bookings.findMany({ where: { title, deleted_at: null }, orderBy: { created_at: 'asc' } });
      if (!parsed.data.room_id || !course.scheduled_date || !course.start_time || !course.end_time) {
        if (!existing.length) return { booking: null, created: false };
        const ids = existing.map((row) => row.id);
        await tx.room_bookings.updateMany({ where: { id: { in: ids }, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: req.user?.email || req.user!.id } });
        for (const row of existing) await tx.audit_logs.create({ data: bookingAudit(req, row.id, 'deleted', 'Removed training room booking', course.branch_id) });
        return { booking: null, created: false };
      }

      const room = await tx.meeting_rooms.findFirst({ where: { id: parsed.data.room_id, deleted_at: null }, select: { id: true, name: true, branch_id: true } });
      if (!room) throw new NotFoundError('Meeting room not found');
      if (room.branch_id && course.branch_id && room.branch_id !== course.branch_id) throw new ForbiddenError('Room is outside the course branch');
      assertRecordAccess(access, { branchId: room.branch_id || course.branch_id }, { allowOwn: false });
      const employee = req.user?.employeeId
        ? await tx.employees.findFirst({ where: { id: req.user.employeeId, deleted_at: null }, select: { id: true } })
        : await tx.employees.findFirst({ where: { deleted_at: null, OR: [{ id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] }, select: { id: true } });
      if (!employee) throw new ValidationError('A linked employee account is required to request a room booking');
      const date = course.scheduled_date;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${room.id}:${date.toISOString().slice(0, 10)}`}, 0))`;
      const activeExisting = existing.find((row) => !['rejected', 'cancelled'].includes(row.status));
      const excluded = existing.map((row) => row.id);
      const overlaps = await tx.room_bookings.findMany({
        where: { room_id: room.id, date, deleted_at: null, status: { notIn: ['rejected', 'cancelled'] }, ...(excluded.length ? { id: { notIn: excluded } } : {}) },
        select: { id: true, title: true, start_time: true, end_time: true },
      });
      const start = minutes(course.start_time); const end = minutes(course.end_time);
      if (end <= start) throw new ValidationError('Course end time must be after its start time');
      const conflict = overlaps.find((row) => start < minutes(timeString(row.end_time)) && end > minutes(timeString(row.start_time)));
      if (conflict) throw new ConflictError(`Room is already booked by ${conflict.title} during this time`);
      const legacyCourses = await tx.training_courses.findMany({
        where: { id: { not: course.id }, deleted_at: null, scheduled_date: date, location: { contains: room.name, mode: 'insensitive' },
          ...(course.branch_id ? { OR: [{ branch_id: null }, { branch_id: course.branch_id }] } : {}) },
        select: { title: true, start_time: true, end_time: true },
      });
      const legacyConflict = legacyCourses.find((row) => row.start_time && row.end_time
        && start < minutes(row.end_time) && end > minutes(row.start_time));
      if (legacyConflict) throw new ConflictError(`Room is already scheduled for ${legacyConflict.title} during this time`);
      const values = {
        room_id: room.id, title, booked_by: employee.id, date,
        start_time: timeDate(course.start_time), end_time: timeDate(course.end_time),
        attendees_count: parsed.data.attendees_count ?? 1,
        special_requirements: parsed.data.special_requirements ?? null, refreshments: parsed.data.refreshments ?? null,
      };
      let booking;
      let created = false;
      if (activeExisting) {
        const sameSchedule = activeExisting.room_id === room.id && activeExisting.date.toISOString().slice(0, 10) === date.toISOString().slice(0, 10)
          && timeString(activeExisting.start_time) === course.start_time.slice(0, 5) && timeString(activeExisting.end_time) === course.end_time.slice(0, 5);
        booking = await tx.room_bookings.update({ where: { id: activeExisting.id }, data: { ...values, status: sameSchedule ? activeExisting.status : 'pending', approved_by: sameSchedule ? activeExisting.approved_by : null, approved_at: sameSchedule ? activeExisting.approved_at : null } });
        const duplicates = existing.filter((row) => row.id !== activeExisting.id);
        if (duplicates.length) await tx.room_bookings.updateMany({ where: { id: { in: duplicates.map((row) => row.id) }, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: req.user?.email || req.user!.id } });
        await tx.audit_logs.create({ data: bookingAudit(req, booking.id, 'updated', 'Updated training room booking', room.branch_id || course.branch_id) });
      } else {
        booking = await tx.room_bookings.create({ data: { ...values, status: 'pending' } });
        created = true;
        await tx.audit_logs.create({ data: bookingAudit(req, booking.id, 'created', 'Requested training room booking', room.branch_id || course.branch_id) });
      }
      return { booking, created };
    }, { timeout: 10000 });
    return res.status(result.created ? 201 : 200).json({ success: true, data: result });
  } catch (error) { next(error); }
});

router.delete('/training/courses/:courseId/room-booking', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.courseId).success) throw new ValidationError('Invalid training course ID');
    const access = await requireModuleAccess(req, 'training');
    const course = await trainingRoomDataService.findUnique('training_courses', { where: { id: req.params.courseId }, select: { id: true, title: true, branch_id: true } });
    if (!course) throw new NotFoundError('Training course not found');
    assertRecordAccess(access, { branchId: course.branch_id }, { allowOwn: false });
    const title = bookingTitle(course.title);
    await trainingRoomDataService.transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.training_courses WHERE id = ${course.id}::uuid FOR UPDATE`;
      const rows = await tx.room_bookings.findMany({ where: { title, deleted_at: null }, select: { id: true } });
      if (!rows.length) return;
      const ids = rows.map((row) => row.id);
      await tx.room_bookings.updateMany({ where: { id: { in: ids }, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: req.user?.email || req.user!.id } });
      for (const row of rows) await tx.audit_logs.create({ data: bookingAudit(req, row.id, 'deleted', 'Removed room booking for deleted training course', course.branch_id) });
    });
    return res.json({ success: true, data: { course_id: course.id } });
  } catch (error) { next(error); }
});

export const trainingRoomController = router;
