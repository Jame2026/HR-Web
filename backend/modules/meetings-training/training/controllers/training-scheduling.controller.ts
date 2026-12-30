import { Router, type Request } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { trainingRoomDataService } from '../../shared/services/training-room-data.service.js';
import { assertRecordAccess, requireModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { projectEmployee } from '../../../employees/mappers/employee-projection.js';
import { bookingAudit, bookingTitle, dateOnly, syncSchema, timeString, uuid } from '../../shared/booking-helpers.js';
import { bookableRoomsWhere } from '../../shared/room-rules.js';
import { courseBookingWhere, syncCourseBooking } from '../services/training-room-booking.service.js';
const roomLookupRouter = Router();

roomLookupRouter.get('/training/rooms', async (req, res, next) => {
  try {
    const query = z.object({ branchId: uuid.optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid room query', z.flattenError(query.error));
    const access = await requireModuleAccess(req, 'meeting-rooms');
    if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
    const branchId = query.data.branchId || access.branchId;
    const rows = await trainingRoomDataService.findMany('meeting_rooms', {
      where: { deleted_at: null, deactivated_at: null, ...bookableRoomsWhere(branchId) },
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
    const room = await trainingRoomDataService.findFirst('meeting_rooms', { where: { id: req.params.roomId, deleted_at: null }, select: { id: true, name: true, branch_id: true, booking_scope: true } });
    if (!room) throw new NotFoundError('Meeting room not found');
    const ownBranchOnly = room.booking_scope === 'branch';
    const scopeBranch = (ownBranchOnly ? room.branch_id : null) || query.data.branchId || access.branchId;
    if (ownBranchOnly && query.data.branchId && query.data.branchId !== room.branch_id) throw new NotFoundError('Meeting room not found');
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
    if (!parsed.success) throw new ValidationError('Invalid training room booking', z.flattenError(parsed.error));
    const access = await requireModuleAccess(req, 'training');
    const course = await trainingRoomDataService.findFirst('training_courses', { where: { id: req.params.courseId, deleted_at: null }, select: { id: true, title: true, branch_id: true, scheduled_date: true, start_time: true, end_time: true } });
    if (!course) throw new NotFoundError('Training course not found');
    assertRecordAccess(access, { branchId: course.branch_id }, { allowOwn: false });
    const result = await trainingRoomDataService.transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.training_courses WHERE id = ${course.id}::uuid FOR UPDATE`;
      const existing = await tx.room_bookings.findMany({ where: courseBookingWhere(course), orderBy: { created_at: 'asc' } });
      return syncCourseBooking(tx, req, access, { course, existing, roomId: parsed.data.room_id, details: parsed.data });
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
    await trainingRoomDataService.transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.training_courses WHERE id = ${course.id}::uuid FOR UPDATE`;
      const rows = await tx.room_bookings.findMany({ where: courseBookingWhere(course), select: { id: true } });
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
