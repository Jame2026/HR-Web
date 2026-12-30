import { logger } from '../../../../config/logger.js';
import { resolveUserIdsForEmployee } from '../../../notifications/notifications/services/notification-recipients.js';
import { notificationService } from '../../../notifications/notifications/services/notification.service.js';

export interface CancelledBooking { id: string; title: string; booked_by: string; date: Date; start_time: Date }

/** One notification per cancelled booking; a failure never blocks the others. */
export async function notifyCancelledBookers(bookings: CancelledBooking[], room: { name: string; branch_id: string | null }) {
  for (const booking of bookings) {
    const when = `${booking.date.toISOString().slice(0, 10)} at ${booking.start_time.toISOString().slice(11, 16)}`;
    try {
      for (const userId of await resolveUserIdsForEmployee(booking.booked_by)) {
        await notificationService.create({
          recipient_user_id: userId, title: 'Room booking cancelled', type: 'warning', source: 'meeting_rooms',
          message: `"${booking.title}" in ${room.name} on ${when} was cancelled because the room is no longer in use.`,
          entity_id: booking.id, branch_id: room.branch_id,
        });
      }
    } catch (error) { logger.warn(`Could not notify about cancelled booking ${booking.id}: ${String(error)}`); }
  }
}
