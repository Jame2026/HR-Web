import { Router, type Request } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { trainingRoomDataService } from '../../shared/services/training-room-data.service.js';
import { assertRecordAccess, requireModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { assertNotPastDate, assertRegularBookingTitle, bookingInput, bookingPatchInput, bookingDecision, bookingActor, bookingAudit, canApproveBookings, canManageRooms, dateOnly, roomInput, timeDate, timeMinutes, timeString, uuid } from '../../shared/booking-helpers.js';
import { assertStorageUrl } from '../../../documents-storage/services/storage-url-policy.js';

async function assertRoomManager(req: Request, access: { global: boolean }) {
  if (!(await canManageRooms(req, access))) throw new ForbiddenError('Meeting room management permission is required');
}
const router = Router();
router.get('/meeting-rooms/rooms', async (req, res, next) => {
  try {
    const query = z.object({ branchId: uuid.optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid room query', z.flattenError(query.error));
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

async function loadMeetingBookings(branchId: string | null, includeDeleted: boolean, dateRange: { gte?: Date; lte?: Date } | undefined) {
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
  return { rooms, bookings: data, training_courses: courses };
}

router.get('/meeting-rooms/bookings', async (req, res, next) => {
  try {
    const query = z.object({ from: dateOnly.optional(), to: dateOnly.optional(), branchId: uuid.optional(), includeDeleted: z.enum(['true', 'false']).optional(), scope: z.enum(['report']).optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid booking query', z.flattenError(query.error));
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
    const data = await loadMeetingBookings(branchId, includeDeleted, dateRange);
    return res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.post('/meeting-rooms/rooms', async (req, res, next) => {
  try {
    const parsed = roomInput.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid meeting room', z.flattenError(parsed.error));
    const access = await requireModuleAccess(req, 'meeting-rooms');
    await assertRoomManager(req, access);
    if (parsed.data.branch_id) assertRecordAccess(access, { branchId: parsed.data.branch_id }, { allowOwn: false });
    assertStorageUrl(req, 'image_url', parsed.data.image_url);
    const { image_url, ...roomData } = parsed.data;
    const room = await trainingRoomDataService.createRoom({ data: roomData, imageUrl: image_url, audit: bookingAudit(req, '', 'created', `Created meeting room ${parsed.data.name}`, parsed.data.branch_id) });
    return res.status(201).json({ success: true, data: room });
  } catch (error) { next(error); }
});

router.put('/meeting-rooms/rooms/:roomId', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.roomId).success) throw new ValidationError('Invalid room ID');
    const parsed = roomInput.partial().strict().safeParse(req.body);
    if (!parsed.success || !Object.keys(parsed.data || {}).length) throw new ValidationError('Invalid meeting room update', parsed.success ? undefined : z.flattenError(parsed.error));
    const access = await requireModuleAccess(req, 'meeting-rooms');
    await assertRoomManager(req, access);
    const existing = await trainingRoomDataService.findFirst('meeting_rooms', { where: { id: req.params.roomId, deleted_at: null }, select: { id: true, branch_id: true } });
    if (!existing) throw new NotFoundError('Meeting room not found');
    assertRecordAccess(access, { branchId: existing.branch_id }, { allowOwn: false });
    if (parsed.data.branch_id !== undefined) assertRecordAccess(access, { branchId: parsed.data.branch_id }, { allowOwn: false });
    if (parsed.data.image_url) {
      const [current] = await trainingRoomDataService.queryRaw<Array<{ image_url: string | null }>>`SELECT image_url FROM public.meeting_rooms WHERE id = ${existing.id}::uuid`;
      assertStorageUrl(req, 'image_url', parsed.data.image_url, current?.image_url);
    }
    const { image_url, ...roomData } = parsed.data;
    const room = await trainingRoomDataService.updateRoom({ id: existing.id, data: roomData, imageUrl: image_url, updateImage: image_url !== undefined, audit: bookingAudit(req, existing.id, 'updated', `Updated meeting room ${existing.id}`, existing.branch_id) });
    return res.json({ success: true, data: room });
  } catch (error) { next(error); }
});

router.delete('/meeting-rooms/rooms/:roomId', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.roomId).success) throw new ValidationError('Invalid room ID');
    const access = await requireModuleAccess(req, 'meeting-rooms');
    await assertRoomManager(req, access);
    const room = await trainingRoomDataService.findFirst('meeting_rooms', { where: { id: req.params.roomId, deleted_at: null }, select: { id: true, name: true, branch_id: true } });
    if (!room) throw new NotFoundError('Meeting room not found');
    assertRecordAccess(access, { branchId: room.branch_id }, { allowOwn: false });
    await trainingRoomDataService.deleteRoom({ id: room.id, audit: bookingAudit(req, room.id, 'deleted', `Removed meeting room ${room.name}`, room.branch_id) });
    return res.json({ success: true, data: { id: room.id } });
  } catch (error) { next(error); }
});

router.post('/meeting-rooms/bookings', async (req, res, next) => {
  try {
    const parsed = bookingInput.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid room booking', z.flattenError(parsed.error));
    const key = z.uuid().safeParse(req.get('Idempotency-Key'));
    if (!key.success) throw new ValidationError('A UUID Idempotency-Key header is required');
    if (timeMinutes(parsed.data.end_time) <= timeMinutes(parsed.data.start_time)) throw new ValidationError('End time must be after start time');
    assertRegularBookingTitle(parsed.data.title);
    assertNotPastDate(parsed.data.date);
    const access = await requireModuleAccess(req, 'meeting-rooms');
    const actor = await bookingActor(req);
    const room = await trainingRoomDataService.findFirst('meeting_rooms', { where: { id: parsed.data.room_id, deleted_at: null }, select: { id: true, capacity: true, branch_id: true } });
    if (!room) throw new NotFoundError('Meeting room not found');
    assertRecordAccess(access, { branchId: room.branch_id }, { allowOwn: false });
    if (room.capacity && parsed.data.attendees_count > room.capacity) throw new ValidationError('Attendee count exceeds room capacity');
    const date = new Date(`${parsed.data.date}T00:00:00.000Z`);
    const requestHash = createHash('sha256').update(JSON.stringify(parsed.data)).digest('hex');
    const booking = await trainingRoomDataService.createBooking({
      actorId: actor.id, idempotencyKey: key.data, requestHash, roomId: room.id, dateText: parsed.data.date, date,
      startTime: parsed.data.start_time, endTime: parsed.data.end_time, data: parsed.data, branchId: room.branch_id,
      auditBase: bookingAudit(req, '', 'created', '', room.branch_id),
    });
    return res.status(201).json({ success: true, data: booking });
  } catch (error) { next(error); }
});

router.put('/meeting-rooms/bookings/:bookingId', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.bookingId).success) throw new ValidationError('Invalid booking ID');
    const parsed = bookingPatchInput.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid room booking', z.flattenError(parsed.error));
    const access = await requireModuleAccess(req, 'meeting-rooms');
    const actor = await bookingActor(req);
    const existing = await trainingRoomDataService.findFirst('room_bookings', { where: { id: req.params.bookingId, deleted_at: null }, select: {
      id: true, booked_by: true, status: true, room_id: true, title: true, date: true, start_time: true, end_time: true,
      attendees_count: true, special_requirements: true, refreshments: true, meeting_rooms: { select: { branch_id: true } },
    } });
    if (!existing) throw new NotFoundError('Room booking not found');
    if (existing.booked_by !== actor.id || existing.status !== 'pending') throw new ForbiddenError('Only your pending bookings can be edited');
    assertRegularBookingTitle(existing.title);
    assertRecordAccess(access, { branchId: existing.meeting_rooms.branch_id }, { allowOwn: false });
    const booking = {
      room_id: parsed.data.room_id ?? existing.room_id,
      title: parsed.data.title ?? existing.title,
      date: parsed.data.date ?? existing.date.toISOString().slice(0, 10),
      start_time: parsed.data.start_time ?? timeString(existing.start_time),
      end_time: parsed.data.end_time ?? timeString(existing.end_time),
      attendees_count: parsed.data.attendees_count ?? existing.attendees_count ?? 1,
      special_requirements: parsed.data.special_requirements === undefined ? existing.special_requirements : parsed.data.special_requirements,
      refreshments: parsed.data.refreshments === undefined ? existing.refreshments : parsed.data.refreshments,
    };
    const complete = bookingInput.safeParse(booking);
    if (!complete.success) throw new ValidationError('Invalid room booking', z.flattenError(complete.error));
    if (timeMinutes(complete.data.end_time) <= timeMinutes(complete.data.start_time)) throw new ValidationError('End time must be after start time');
    assertRegularBookingTitle(complete.data.title);
    assertNotPastDate(complete.data.date);
    const room = await trainingRoomDataService.findFirst('meeting_rooms', { where: { id: complete.data.room_id, deleted_at: null }, select: { id: true, capacity: true, branch_id: true } });
    if (!room) throw new NotFoundError('Meeting room not found');
    assertRecordAccess(access, { branchId: room.branch_id }, { allowOwn: false });
    if (room.capacity && complete.data.attendees_count > room.capacity) throw new ValidationError('Attendee count exceeds room capacity');
    const date = new Date(`${complete.data.date}T00:00:00.000Z`);
    const updated = await trainingRoomDataService.editBooking({
      id: existing.id, roomId: room.id, dateText: complete.data.date, date, startTime: complete.data.start_time,
      endTime: complete.data.end_time, data: complete.data, auditBase: bookingAudit(req, existing.id, 'updated', '', room.branch_id),
    });
    return res.json({ success: true, data: updated });
  } catch (error) { next(error); }
});

router.post('/meeting-rooms/bookings/:bookingId/cancel', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.bookingId).success) throw new ValidationError('Invalid booking ID');
    const parsed = z.object({ reason: z.string().trim().max(1000).optional() }).strict().safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid cancellation request', z.flattenError(parsed.error));
    const access = await requireModuleAccess(req, 'meeting-rooms');
    const actor = await bookingActor(req);
    const booking = await trainingRoomDataService.findFirst('room_bookings', { where: { id: req.params.bookingId, deleted_at: null }, select: { id: true, title: true, booked_by: true, status: true, meeting_rooms: { select: { branch_id: true } } } });
    if (!booking) throw new NotFoundError('Room booking not found');
    if (booking.booked_by !== actor.id || ['cancelled', 'rejected'].includes(booking.status)) throw new ForbiddenError('Only your active bookings can be cancelled');
    assertRecordAccess(access, { branchId: booking.meeting_rooms.branch_id }, { allowOwn: false });
    const updated = await trainingRoomDataService.cancelBooking({ id: booking.id, status: booking.status, actorId: actor.id, reason: parsed.data.reason || 'Cancelled by employee', audit: bookingAudit(req, booking.id, 'cancelled', `Cancelled room booking: ${booking.title}`, booking.meeting_rooms.branch_id) });
    return res.json({ success: true, data: updated });
  } catch (error) { next(error); }
});

type BookingDecision = z.infer<typeof bookingDecision>;
type BookingAccess = Awaited<ReturnType<typeof requireModuleAccess>>;
type BookingActor = Awaited<ReturnType<typeof bookingActor>>;

async function decideTrainingBooking(req: Request, bookingId: string, decision: BookingDecision, access: BookingAccess, actor: BookingActor) {
  const courseId = bookingId.slice('training-'.length);
  if (!uuid.safeParse(courseId).success || !decision.synthetic) throw new ValidationError('Invalid training booking decision');
  const course = await trainingRoomDataService.findFirst('training_courses', { where: { id: courseId, deleted_at: null }, select: { id: true, title: true, branch_id: true, scheduled_date: true, start_time: true, end_time: true } });
  if (!course) throw new NotFoundError('Training course not found');
  if (!course.scheduled_date || !course.start_time || !course.end_time) throw new ValidationError('The training course has no schedule to book');
  const scheduleMatches = decision.synthetic.date === course.scheduled_date.toISOString().slice(0, 10)
    && timeString(decision.synthetic.start_time) === timeString(course.start_time)
    && timeString(decision.synthetic.end_time) === timeString(course.end_time);
  if (!scheduleMatches) throw new ValidationError('Training booking time does not match the course schedule');
  const room = await trainingRoomDataService.findFirst('meeting_rooms', { where: { id: decision.synthetic.room_id, deleted_at: null }, select: { id: true, branch_id: true } });
  if (!room) throw new NotFoundError('Meeting room not found');
  if (room.branch_id && course.branch_id && room.branch_id !== course.branch_id) throw new ForbiddenError('Room is outside the training branch');
  const branchId = room.branch_id || course.branch_id;
  assertRecordAccess(access, { branchId }, { allowOwn: false });
  if (decision.synthetic.title !== `🎓 Training: ${course.title}`) throw new ValidationError('Training booking details do not match the course');
  const input = decision.synthetic;
  if (timeMinutes(input.end_time) <= timeMinutes(input.start_time)) throw new ValidationError('End time must be after start time');
  const lockKey = `${room.id}:${input.date}`;
  const result = await trainingRoomDataService.transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
    const priorTrainingBooking = await tx.room_bookings.findFirst({ where: { room_id: room.id, title: input.title, date: new Date(`${input.date}T00:00:00.000Z`), start_time: timeDate(input.start_time), end_time: timeDate(input.end_time), deleted_at: null } });
    if (priorTrainingBooking) {
      if (priorTrainingBooking.status === decision.status) return priorTrainingBooking;
      throw new ConflictError('A training booking already exists with a different decision');
    }
    const overlaps = await tx.room_bookings.findMany({ where: { room_id: room.id, date: new Date(`${input.date}T00:00:00.000Z`), deleted_at: null, status: { notIn: ['rejected', 'cancelled'] } }, select: { start_time: true, end_time: true } });
    if (overlaps.some((row) => timeMinutes(timeString(row.start_time)) < timeMinutes(input.end_time) && timeMinutes(timeString(row.end_time)) > timeMinutes(input.start_time))) throw new ConflictError('Room is already booked during this time');
    const created = await tx.room_bookings.create({ data: { room_id: room.id, title: input.title, booked_by: actor.id, date: new Date(`${input.date}T00:00:00.000Z`), start_time: timeDate(input.start_time), end_time: timeDate(input.end_time), attendees_count: input.attendees_count, status: decision.status, rejection_reason: decision.reason || null, approved_by: decision.status === 'approved' ? actor.id : null, approved_at: decision.status === 'approved' ? new Date() : null, approved_requirements: decision.approved_requirements, declined_requirements: decision.declined_requirements, approved_refreshments: decision.approved_refreshments, declined_refreshments: decision.declined_refreshments, approval_notes: decision.approval_notes } });
    await tx.audit_logs.create({ data: bookingAudit(req, created.id, decision.status, `${decision.status} training room booking`, branchId) });
    return created;
  }, { timeout: 10000 });
  return { result, bookingId: result.id };
}

async function decideRegularBooking(req: Request, bookingId: string, decision: BookingDecision, access: BookingAccess, actor: BookingActor) {
  if (!uuid.safeParse(bookingId).success || decision.synthetic) throw new ValidationError('Invalid room booking ID');
  const booking = await trainingRoomDataService.findFirst('room_bookings', { where: { id: bookingId, deleted_at: null }, select: { id: true, title: true, status: true, booked_by: true, meeting_rooms: { select: { branch_id: true } } } });
  if (!booking) throw new NotFoundError('Room booking not found');
  if (booking.booked_by === actor.id) throw new ForbiddenError('You cannot review your own booking');
  if (booking.status !== 'pending' && !(booking.status === 'approved' && decision.status === 'cancelled')) throw new ConflictError('Only pending bookings can be reviewed');
  const branchId = booking.meeting_rooms.branch_id;
  assertRecordAccess(access, { branchId }, { allowOwn: false });
  const result = await trainingRoomDataService.transaction(async (tx) => {
    const update = await tx.room_bookings.updateMany({ where: { id: booking.id, status: booking.status, deleted_at: null }, data: {
      status: decision.status, approved_by: decision.status === 'approved' ? actor.id : null, approved_at: decision.status === 'approved' ? new Date() : null,
      cancelled_by: decision.status === 'cancelled' ? actor.id : null, cancelled_at: decision.status === 'cancelled' ? new Date() : null,
      rejection_reason: decision.reason || null, approved_requirements: decision.approved_requirements, declined_requirements: decision.declined_requirements,
      approved_refreshments: decision.approved_refreshments, declined_refreshments: decision.declined_refreshments, approval_notes: decision.approval_notes,
    } });
    if (!update.count) throw new ConflictError('Booking changed; reload and try again');
    await tx.audit_logs.create({ data: bookingAudit(req, booking.id, decision.status, `${decision.status} room booking: ${booking.title}`, branchId) });
    return tx.room_bookings.findUnique({ where: { id: booking.id } });
  });
  return { result, bookingId };
}

router.post('/meeting-rooms/bookings/:bookingId/decision', async (req, res, next) => {
  try {
    const parsed = bookingDecision.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid booking decision', z.flattenError(parsed.error));
    const access = await requireModuleAccess(req, 'meeting-rooms');
    if (!(await canApproveBookings(req))) throw new ForbiddenError('Meeting room approval permission is required');
    const actor = await bookingActor(req);
    const { result, bookingId } = req.params.bookingId.startsWith('training-')
      ? await decideTrainingBooking(req, req.params.bookingId, parsed.data, access, actor)
      : await decideRegularBooking(req, req.params.bookingId, parsed.data, access, actor);
    return res.json({ success: true, data: result, booking_id: bookingId });
  } catch (error) { next(error); }
});
export const meetingRoomsController = router;
