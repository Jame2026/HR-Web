import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import { assertRecordAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { assertRoomOpen } from '../../shared/services/training-room-data.service.js';
import { assertRoomBookable, bookableRoomsWhere } from '../../shared/room-rules.js';
import { bookingAudit, bookingTitle, minutes, timeDate, timeString } from '../../shared/booking-helpers.js';

export interface BookableCourse {
  id: string; title: string; branch_id: string | null;
  scheduled_date: Date | null; start_time: string | null; end_time: string | null;
}
export interface BookingDetails { attendees_count?: number | null; special_requirements?: string | null; refreshments?: string | null }

/** A course's bookings: linked by ID, or by title for bookings made before the link existed. */
export function courseBookingWhere(course: { id: string; title: string; branch_id: string | null }, date?: Date | null) {
  const unlinked = {
    training_course_id: null, title: bookingTitle(course.title), ...(date ? { date } : {}),
    ...(course.branch_id ? { meeting_rooms: bookableRoomsWhere(course.branch_id) } : {}),
  };
  return { deleted_at: null, OR: [{ training_course_id: course.id }, unlinked] };
}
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

/**
 * The one way a course's room booking is written. `existing` are the course's current bookings. Runs inside the
 * caller's transaction; a new or moved booking goes back to pending approval. No room or schedule removes them.
 */
export async function syncCourseBooking(
  tx: Prisma.TransactionClient, req: Request, access: Parameters<typeof assertRecordAccess>[0],
  input: { course: BookableCourse; existing: Array<Prisma.room_bookingsGetPayload<object>>; roomId: string | null; details: BookingDetails },
) {
  const { course, existing, roomId, details } = input;
  const { scheduled_date: date, start_time, end_time } = course;
  if (!roomId || !date || !start_time || !end_time) {
    await removeTrainingBookings(tx, req, existing, course.branch_id);
    return { booking: null, created: false };
  }

  const room = await tx.meeting_rooms.findFirst({ where: { id: roomId, deleted_at: null }, select: { id: true, name: true, branch_id: true, booking_scope: true, deactivated_at: true } });
  if (!room) throw new NotFoundError('Meeting room not found');
  assertRoomBookable(room, course.branch_id);
  assertRecordAccess(access, { branchId: course.branch_id || room.branch_id }, { allowOwn: false });
  const employee = await findBookingEmployee(tx, req);
  const roomLockKey = `${room.id}:${date.toISOString().slice(0, 10)}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${roomLockKey}, 0))`;
  await assertRoomOpen(tx, room.id);
  const activeExisting = existing.find((row) => !['rejected', 'cancelled'].includes(row.status));
  await assertTrainingRoomAvailable(tx, { ...course, start_time, end_time }, room, date, existing.map((row) => row.id));

  const values = {
    room_id: room.id, training_course_id: course.id, title: bookingTitle(course.title), booked_by: employee.id, date,
    start_time: timeDate(start_time), end_time: timeDate(end_time),
    attendees_count: details.attendees_count ?? 1,
    special_requirements: details.special_requirements ?? null, refreshments: details.refreshments ?? null,
  };
  const auditBranch = room.branch_id || course.branch_id;
  if (!activeExisting) {
    const booking = await tx.room_bookings.create({ data: { ...values, status: 'pending' } });
    await tx.audit_logs.create({ data: bookingAudit(req, booking.id, 'created', 'Requested training room booking', auditBranch) });
    return { booking, created: true };
  }
  const same = hasSameSchedule(activeExisting, room.id, date, start_time, end_time);
  const booking = await tx.room_bookings.update({
    where: { id: activeExisting.id },
    data: { ...values, status: same ? activeExisting.status : 'pending', approved_by: same ? activeExisting.approved_by : null, approved_at: same ? activeExisting.approved_at : null },
  });
  const duplicates = existing.filter((row) => row.id !== activeExisting.id);
  if (duplicates.length) await tx.room_bookings.updateMany({ where: { id: { in: duplicates.map((row) => row.id) }, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: req.user?.email || req.user!.id } });
  await tx.audit_logs.create({ data: bookingAudit(req, booking.id, 'updated', 'Updated training room booking', auditBranch) });
  return { booking, created: false };
}
