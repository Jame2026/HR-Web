import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { bookingTitle, todayInPhnomPenh } from '../../shared/booking-helpers.js';
import type { CourseInput } from '../training.types.js';
import { canManageCourse, isoDate, replaceDescription } from '../training-rules.js';
import { findVisibleCourse, LIVE_ENROLLMENTS, type TrainingCaller, type TrainingDb } from './training.service.js';
import { courseBookingWhere, syncCourseBooking, type BookingDetails } from './training-room-booking.service.js';

const nowInPhnomPenh = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Phnom_Penh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());

/** Catering and requirement notes kept in the hidden schedule comment of a description. */
function metaDetails(description: string | null | undefined): BookingDetails {
  try {
    const meta = JSON.parse(description?.match(/<!--SCHEDULE_META:([\s\S]*?)-->/)?.[1] ?? '{}');
    const text = (value: unknown) => typeof value === 'string' && value ? value : null;
    return { special_requirements: text(meta.special_requirements), refreshments: text(meta.refreshments) };
  } catch {
    return {};
  }
}

async function creatorName(tx: Prisma.TransactionClient, req: Request, access: TrainingCaller) {
  const person = access.employeeId
    ? await tx.employees.findFirst({ where: { id: access.employeeId }, select: { first_name: true, last_name: true } })
    : null;
  return person ? `${person.first_name} ${person.last_name}`.trim() : req.user?.email || req.user!.id;
}

export function createTrainingCourseService(db: TrainingDb = prisma, syncBooking: typeof syncCourseBooking = syncCourseBooking) {
  /** Creates (no id) or updates a course and keeps its room booking in step, in one transaction. */
  async function save(req: Request, access: TrainingCaller, input: CourseInput, id?: string) {
    const assertManage = (branchId: string | null) => {
      if (!canManageCourse(access, branchId)) {
        throw new ForbiddenError(branchId ? 'You can only manage courses of your own branch' : 'Only company-wide administrators can manage company-wide courses');
      }
    };
    assertManage(input.branchId);

    const startTime = input.startTime.slice(0, 5);
    const endTime = input.endTime.slice(0, 5);
    const roomId = input.locationType === 'room' ? input.roomId! : null;
    const minutesOf = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

    return db.$transaction(async (tx) => {
      // Read only after locking, so the manage check and every comparison see the row being updated.
      if (id) await tx.$queryRaw`SELECT id FROM public.training_courses WHERE id = ${id}::uuid FOR UPDATE`;
      const stored = id ? await findVisibleCourse(tx, access, id) : null;
      if (stored) assertManage(stored.branch_id);
      const scheduleChanged = !stored || isoDate(stored.scheduled_date) !== input.date
        || stored.start_time?.slice(0, 5) !== startTime || stored.end_time?.slice(0, 5) !== endTime;
      const today = todayInPhnomPenh();
      if (scheduleChanged && (input.date < today || (input.date === today && startTime < nowInPhnomPenh()))) {
        throw new ValidationError('The course cannot start in the past');
      }
      if (input.branchId && input.branchId !== stored?.branch_id) {
        if (!await tx.branches.findFirst({ where: { id: input.branchId }, select: { id: true } })) throw new ValidationError('Branch not found');
        if (stored) {
          const outside = await tx.training_enrollments.findMany({
            where: { ...LIVE_ENROLLMENTS, course_id: stored.id, employees: { deleted_at: null, OR: [{ branch_id: null }, { branch_id: { not: input.branchId } }] } },
            select: { id: true },
          });
          if (outside.length) throw new ConflictError(`${outside.length} enrolled staff are not in the selected branch`);
        }
      }
      let location = input.location ?? null;
      if (roomId) {
        const room = await tx.meeting_rooms.findFirst({ where: { id: roomId, deleted_at: null }, select: { name: true } });
        if (!room) throw new ValidationError('Meeting room not found');
        location = room.name;
      }
      const description = input.description === undefined ? stored?.description ?? null : replaceDescription(stored?.description, input.description);
      const data = {
        title: input.title,
        category: input.category,
        branch_id: input.branchId,
        scheduled_date: new Date(`${input.date}T00:00:00.000Z`),
        start_time: startTime,
        end_time: endTime,
        duration_hours: Math.round((minutesOf(endTime) - minutesOf(startTime)) / 60 * 100) / 100,
        location_type: input.locationType,
        meeting_room_id: roomId,
        location,
        format: input.locationType === 'online' ? 'online' : 'in_person',
        description,
        ...(input.instructor === undefined ? {} : { instructor: input.instructor }),
        ...(input.finishBy === undefined ? {} : { finish_by: input.finishBy ? new Date(`${input.finishBy}T00:00:00.000Z`) : null }),
      };
      const course = stored
        ? await tx.training_courses.update({ where: { id: stored.id }, data })
        : await tx.training_courses.create({ data: { ...data, status: 'active', created_by_name: await creatorName(tx, req, access) } });

      // Leave the booking (and its approval) alone when nothing it shows has changed.
      const bookingChanged = !stored ? roomId !== null : scheduleChanged || stored.title !== course.title
        || stored.branch_id !== course.branch_id || stored.meeting_room_id !== roomId;
      if (bookingChanged) {
        // Older, unlinked bookings are matched by title, so also by the old date to spare namesake courses.
        const existing = stored ? await tx.room_bookings.findMany({
          where: courseBookingWhere(stored, stored.scheduled_date),
          orderBy: { created_at: 'asc' },
        }) : [];
        const current = existing.find((row) => !['rejected', 'cancelled'].includes(row.status));
        const meta = metaDetails(course.description);
        await syncBooking(tx, req, access, {
          course, existing, roomId,
          details: {
            attendees_count: current?.attendees_count,
            special_requirements: current?.special_requirements ?? meta.special_requirements,
            refreshments: current?.refreshments ?? meta.refreshments,
          },
        });
      }
      return { id: course.id, branchId: course.branch_id };
    }, { timeout: 10000 });
  }
  return { save };
}

export const trainingCourseService = createTrainingCourseService();
