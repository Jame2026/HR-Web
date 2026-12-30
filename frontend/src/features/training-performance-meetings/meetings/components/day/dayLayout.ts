import type { Booking, MeetingRoom } from "../../types";

export type DayFilter = "all" | "mine" | "pending";
export interface DayHours { startTime: string; endTime: string; timezone: string }
export interface MinuteRange { start: number; end: number }

export const toMinutes = (time: string): number => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
};

export const toClock = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

const span = (b: Booking): MinuteRange => ({ start: toMinutes(b.start_time), end: toMinutes(b.end_time) });

export const isVisible = (b: Booking): boolean => b.status === "approved" || b.status === "pending";

/** Whole-hour range of the working day, widened to fit every visible booking. */
export function hourRange(hours: DayHours, bookings: Booking[]): MinuteRange {
  const spans = bookings.filter(isVisible).map(span);
  const start = Math.min(toMinutes(hours.startTime), ...spans.map((s) => s.start));
  const end = Math.max(toMinutes(hours.endTime), ...spans.map((s) => s.end));
  const from = Math.floor(start / 60) * 60;
  return { start: from, end: Math.max(Math.ceil(end / 60) * 60, from + 60) };
}

export const percentOf = (minutes: number, range: MinuteRange): number =>
  ((minutes - range.start) / (range.end - range.start)) * 100;

/** Stacks overlapping bookings (e.g. competing requests) so none hides another. */
export function layoutBookings(bookings: Booking[]) {
  const sorted = bookings.filter(isVisible).map((booking) => ({ booking, ...span(booking), lane: 0 }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const laneEnds: number[] = [];
  for (const item of sorted) {
    const free = laneEnds.findIndex((end) => end <= item.start);
    item.lane = free === -1 ? laneEnds.length : free;
    laneEnds[item.lane] = item.end;
  }
  return { items: sorted, lanes: Math.max(laneEnds.length, 1) };
}

/** First unbooked minute inside the hour starting at `hour`, or null when fully booked. */
export function freeStart(hour: number, bookings: Booking[]): number | null {
  let at = hour;
  for (const s of bookings.filter(isVisible).map(span).sort((a, b) => a.start - b.start)) {
    if (s.start <= at && s.end > at) at = s.end;
  }
  return at < hour + 60 ? at : null;
}

/** Calendar date and minute of the day as seen in the company time zone. */
export function zonedNow(timeZone: string, now: Date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(now).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

export const isPast = (date: string, minutes: number, now: { date: string; minutes: number }): boolean =>
  date < now.date || (date === now.date && minutes < now.minutes);

export const hostName = (b: Booking): string =>
  b.employees ? `${b.employees.last_name} ${b.employees.first_name}`.trim() : "";

export interface DayQuery { filter: DayFilter; search: string; myEmployeeId?: string | null }

export function matchesQuery(booking: Booking, room: MeetingRoom, { filter, search, myEmployeeId }: DayQuery): boolean {
  if (filter === "mine" && booking.booked_by !== myEmployeeId) return false;
  if (filter === "pending" && booking.status !== "pending") return false;
  const needle = search.trim().toLowerCase();
  const first = booking.employees?.first_name ?? "";
  const last = booking.employees?.last_name ?? "";
  return !needle || [booking.title, room.name, `${first} ${last}`, `${last} ${first}`]
    .some((text) => text.toLowerCase().includes(needle));
}

export function groupByBranch(rooms: MeetingRoom[]) {
  const groups = new Map<string | null, MeetingRoom[]>();
  for (const room of rooms) {
    const name = room.branch_name ?? room.branches?.name ?? null;
    groups.set(name, [...(groups.get(name) ?? []), room]);
  }
  return [...groups].map(([name, list]) => ({ name, rooms: list }));
}
