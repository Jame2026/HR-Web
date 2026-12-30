import type { Booking } from "../../types";
import { isPast, isVisible, toClock, toMinutes } from "../day/dayLayout.ts";

export interface Slot { roomId: string; date: string; start: string; end: string }
export interface Now { date: string; minutes: number }

const LAST_MINUTE = 23 * 60 + 59;

/** Pending or approved booking overlapping the slot. Back-to-back is allowed. */
export function findClash(bookings: Booking[], slot: Slot, excludeId?: string): Booking | undefined {
  const start = toMinutes(slot.start);
  const end = toMinutes(slot.end);
  return bookings.find((b) => b.id !== excludeId && b.room_id === slot.roomId && b.date === slot.date
    && isVisible(b) && toMinutes(b.start_time) < end && toMinutes(b.end_time) > start);
}

/** End time that keeps the previous length (1 hour when there was none). */
export function shiftEnd(start: string, end: string, nextStart: string): string {
  if (!nextStart) return end;
  const length = start && end ? toMinutes(end) - toMinutes(start) : 0;
  return toClock(Math.min(toMinutes(nextStart) + (length > 0 ? length : 60), LAST_MINUTE));
}

/** Why the slot cannot be booked, or null. `now` is in the company time zone. */
export function timeError({ date, start, end }: Slot, now: Now): string | null {
  if (!date || !start || !end) return "Choose a date and time.";
  if (toMinutes(end) <= toMinutes(start)) return "End time must be after start time.";
  if (isPast(date, toMinutes(start), now)) return "This time has already passed.";
  return null;
}
