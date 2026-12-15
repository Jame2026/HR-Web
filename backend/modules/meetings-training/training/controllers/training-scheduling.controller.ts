import { Router, type Request } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { trainingRoomDataService } from '../../shared/services/training-room-data.service.js';
import { assertRecordAccess, requireModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { projectEmployee } from '../../../employees/mappers/employee-projection.js';
import { bookingAudit, bookingTitle, dateOnly, minutes, syncSchema, timeDate, timeString, uuid } from '../../shared/booking-helpers.js';
const roomLookupRouter = Router();

function courseBookingWhere(title: string, branchId: string | null) {
  return { title, deleted_at: null, ...(branchId ? { meeting_rooms: { OR: [{ branch_id: null }, { branch_id: branchId }] } } : {}) };
}
roomLookupRouter.get('/training/rooms', async (req, res, next) => {
  try {
    const query = z.object({ branchId: uuid.optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid room query', z.flattenError(query.error));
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

const router = Router();
// Meeting-room operations endpoints. Keep these separate from the training
// compatibility routes because they require meeting-rooms module access.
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
    if (!query.success) throw new ValidationError('Invalid room schedule query', z.flattenError(query.error));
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

async function removeTrainingBookings(tx: Prisma.TransactionClient, req: Request, existing: Array<{ id: string }>, branchId: string | null) {
  if (!existing.length) return;
  const ids = existing.map((row) => row.id);
  await tx.room_bookings.updateMany({ where: { id: { in: ids }, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: req.user?.email || req.user!.id } });
  for (const row of existing) await tx.audit_logs.create({ data: bookingAudit(req, row.id, 'deleted', 'Removed training room booking', branchId) });
}

async function findBookingEmployee(tx: Prisma.TransactionClient, req: Request) {
  const where = req.user?.employeeId
    ? { id: req.user.employeeId, deleted_at: null }
    : { deleted_at: null, OR: [{ id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] };
  const employee = await tx.employees.findFirst({ where, select: { id: true } });
  if (!employee) throw new ValidationError('A linked employee account is required to request a room booking');
  return employee;
}

function hasSameSchedule(booking: { room_id: string; date: Date; start_time: Date; end_time: Date }, roomId: string, date: Date, start: string, end: string) {
  return booking.room_id === roomId && booking.date.toISOString().slice(0, 10) === date.toISOString().slice(0, 10)
    && timeString(booking.start_time) === start.slice(0, 5) && timeString(booking.end_time) === end.slice(0, 5);
}

async function assertTrainingRoomAvailable(tx: Prisma.TransactionClient, course: { id: string; branch_id: string | null; start_time: string; end_time: string }, room: { id: string; name: string }, date: Date, existingIds: string[]) {
  const excluded = existingIds;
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
}

router.put('/training/courses/:courseId/room-booking', async (req, res, next) => {
  try {
    if (!uuid.safeParse(req.params.courseId).success) throw new ValidationError('Invalid training course ID');
    const parsed = syncSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid training room booking', z.flattenError(parsed.error));
    const access = await requireModuleAccess(req, 'training');
    const course = await trainingRoomDataService.findFirst('training_courses', { where: { id: req.params.courseId, deleted_at: null }, select: { id: true, title: true, branch_id: true, scheduled_date: true, start_time: true, end_time: true } });
    if (!course) throw new NotFoundError('Training course not found');
    assertRecordAccess(access, { branchId: course.branch_id }, { allowOwn: false });
    const title = bookingTitle(course.title);
    const result = await trainingRoomDataService.transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.training_courses WHERE id = ${course.id}::uuid FOR UPDATE`;
      const existing = await tx.room_bookings.findMany({ where: courseBookingWhere(title, course.branch_id), orderBy: { created_at: 'asc' } });
      if (!parsed.data.room_id || !course.scheduled_date || !course.start_time || !course.end_time) {
        await removeTrainingBookings(tx, req, existing, course.branch_id);
        return { booking: null, created: false };
      }

      const room = await tx.meeting_rooms.findFirst({ where: { id: parsed.data.room_id, deleted_at: null }, select: { id: true, name: true, branch_id: true } });
      if (!room) throw new NotFoundError('Meeting room not found');
      if (room.branch_id && course.branch_id && room.branch_id !== course.branch_id) throw new ForbiddenError('Room is outside the course branch');
      assertRecordAccess(access, { branchId: room.branch_id || course.branch_id }, { allowOwn: false });
      const employee = await findBookingEmployee(tx, req);
      const date = course.scheduled_date;
      const roomLockKey = `${room.id}:${date.toISOString().slice(0, 10)}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${roomLockKey}, 0))`;
      const activeExisting = existing.find((row) => !['rejected', 'cancelled'].includes(row.status));
      await assertTrainingRoomAvailable(tx, { ...course, start_time: course.start_time, end_time: course.end_time }, room, date, existing.map((row) => row.id));

      const values = {
        room_id: room.id, title, booked_by: employee.id, date,
        start_time: timeDate(course.start_time), end_time: timeDate(course.end_time),
        attendees_count: parsed.data.attendees_count ?? 1,
        special_requirements: parsed.data.special_requirements ?? null, refreshments: parsed.data.refreshments ?? null,
      };
      let booking;
      let created = false;
      if (activeExisting) {
        const sameSchedule = hasSameSchedule(activeExisting, room.id, date, course.start_time, course.end_time);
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
      const rows = await tx.room_bookings.findMany({ where: courseBookingWhere(title, course.branch_id), select: { id: true } });
      if (!rows.length) return;
      const ids = rows.map((row) => row.id);
      await tx.room_bookings.updateMany({ where: { id: { in: ids }, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: req.user?.email || req.user!.id } });
      for (const row of rows) await tx.audit_logs.create({ data: bookingAudit(req, row.id, 'deleted', 'Removed room booking for deleted training course', course.branch_id) });
    });
    return res.json({ success: true, data: { course_id: course.id } });
  } catch (error) { next(error); }
});
export const trainingSchedulingController = router;
export const trainingRoomLookupController = roomLookupRouter;
