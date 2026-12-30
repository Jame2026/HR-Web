/**
 * Books rooms for upcoming courses that name a meeting room but hold no booking.
 * Dry run unless `--apply --employee <uuid>` (the employee recorded as requester). Bookings are pending.
 */
import { prisma } from '../config/database.js';
import { bookingTitle, timeDate, todayInPhnomPenh } from '../modules/meetings-training/shared/booking-helpers.js';
import { roomBookableBy } from '../modules/meetings-training/shared/room-rules.js';
import { courseBookingWhere } from '../modules/meetings-training/training/services/training-room-booking.service.js';
import { databaseConflictMessage } from '../utils/database-conflict.js';

const apply = process.argv.includes('--apply');
const employeeId = process.argv[process.argv.indexOf('--employee') + 1];

async function main() {
  if (apply && (!process.argv.includes('--employee') || !employeeId)) throw new Error('--apply needs --employee <uuid>');
  const rooms = await prisma.meeting_rooms.findMany({ where: { deleted_at: null, deactivated_at: null } });
  const courses = await prisma.training_courses.findMany({
    where: { deleted_at: null, scheduled_date: { gte: new Date(`${todayInPhnomPenh()}T00:00:00.000Z`) }, start_time: { not: null }, end_time: { not: null } },
  });
  for (const course of courses) {
    const date = course.scheduled_date!;
    if (await prisma.room_bookings.count({ where: courseBookingWhere(course, date) })) continue;
    const typed = course.location?.trim().toLowerCase();
    const matches = rooms.filter((room) => (course.meeting_room_id
      ? room.id === course.meeting_room_id
      : room.name.trim().toLowerCase() === typed) && roomBookableBy(room, course.branch_id));
    const label = `${course.title} (${date.toISOString().slice(0, 10)} ${course.start_time}-${course.end_time})`;
    if (matches.length !== 1) { console.log(`UNMATCHED ${label}: "${course.location ?? ''}"`); continue; }
    const room = matches[0]!;
    const clash = await prisma.room_bookings.findFirst({
      where: {
        room_id: room.id, date, deleted_at: null, status: { in: ['pending', 'approved'] },
        start_time: { lt: timeDate(course.end_time!) }, end_time: { gt: timeDate(course.start_time!) },
      },
    });
    if (clash) { console.log(`CONFLICT ${label} in ${room.name}: ${clash.title}`); continue; }
    console.log(`${apply ? 'BOOK' : 'WOULD BOOK'} ${label} in ${room.name}`);
    if (!apply) continue;
    try {
      await prisma.room_bookings.create({ data: {
        room_id: room.id, training_course_id: course.id, title: bookingTitle(course.title), booked_by: employeeId!, date,
        start_time: timeDate(course.start_time!), end_time: timeDate(course.end_time!), status: 'pending',
      } });
    } catch (error) {
      const conflict = databaseConflictMessage(error);
      if (!conflict) throw error;
      console.log(`CONFLICT ${label}: ${conflict}`);
    }
  }
}

main().finally(() => prisma.$disconnect());
