/**
 * Pure leave rules for the Attendance Logs table.
 *
 * Kept free of `api` and `@/` imports so the node test runner can import this file
 * directly; `attendanceLeaveService.ts` re-exports everything here alongside the
 * network call.
 */
export type LeavePortion = "FULL" | "AM" | "PM";
export type LeaveHighlightStatus = "approved" | "pending";

export interface AttendanceLeave {
  id: string;
  typeCode: string;
  typeName: string;
  color: string;
  status: LeaveHighlightStatus;
  portion: LeavePortion;
}

export interface LeaveDayEntry extends AttendanceLeave {
  employeeId: string;
  date: string;
}

/** Index key: one employee, one date. */
export const leaveKey = (employeeId: string, date: string) => `${employeeId}_${(date || "").slice(0, 10)}`;

/** Builds the lookup the attendance table reads per row. */
export function buildLeaveIndex(days: LeaveDayEntry[] = []): Map<string, AttendanceLeave> {
  const index = new Map<string, AttendanceLeave>();
  for (const day of days) {
    const key = leaveKey(day.employeeId, day.date);
    const existing = index.get(key);
    // Approved outranks pending when both somehow cover the same day.
    if (existing?.status === "approved") continue;
    index.set(key, {
      id: day.id, typeCode: day.typeCode, typeName: day.typeName,
      color: day.color, status: day.status, portion: day.portion,
    });
  }
  return index;
}

/**
 * True when the leave clears the half of the day a punch would be measured in.
 * An AM half-day leave leaves the afternoon late/early rules untouched.
 */
export function coversHalf(leave: AttendanceLeave, half: "morning" | "afternoon"): boolean {
  if (leave.portion === "FULL") return true;
  return leave.portion === (half === "morning" ? "AM" : "PM");
}

export interface LeaveDayContext {
  hasLeave: boolean;
  isHoliday: boolean;
  /** A rest day per the schedule template, or an unscheduled weekend. */
  isOffDay: boolean;
  /** The date is after today, so attendance has not happened yet. */
  isFuture: boolean;
}

/**
 * Status priority: public holiday > approved leave > pending leave > normal attendance.
 *
 * A rest day or public holiday is never relabelled as leave: the person was not
 * expected to work, so highlighting it would invent a working day. A future date is
 * not highlighted either, because nothing has been taken yet.
 */
export function leaveOverridesDay(context: LeaveDayContext): boolean {
  const { hasLeave, isHoliday, isOffDay, isFuture } = context;
  return hasLeave && !isHoliday && !isOffDay && !isFuture;
}

/**
 * A punch on a full day of approved leave is kept and flagged for HR review,
 * rather than silently overwriting either record.
 */
export function clockedInDuringLeave(leave: AttendanceLeave | null, hasPunch: boolean): boolean {
  if (!leave || !hasPunch) return false;
  return leave.status === "approved" && leave.portion === "FULL";
}

/** Human label for the badge, e.g. "On leave – Sick Leave (AM)". */
export function onLeaveLabel(leave: AttendanceLeave): string {
  const suffix = leave.portion === "FULL" ? "" : ` (${leave.portion})`;
  const prefix = leave.status === "approved" ? "On leave" : "Leave pending";
  return `${prefix} – ${leave.typeName}${suffix}`;
}
