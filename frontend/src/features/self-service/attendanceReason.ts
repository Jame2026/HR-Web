import { zonedParts } from "@/lib/date";
import { needsReasonAt } from "./reasonPrompt";

/**
 * Re-exported so existing imports keep working; the implementations live in
 * reasonPrompt.ts, which has no path aliases and is unit tested directly.
 */
export {
  clockLabel,
  needsReasonAt,
  readReasonRequired,
  type AttendanceReasonAction,
  type ReasonRequiredCode,
  type ReasonRequiredDetails,
  type ShiftToday,
} from "./reasonPrompt";

/**
 * Local estimate of the rule, used to open the modal before the request is sent.
 * The server is the source of truth (shift-window.ts); this only avoids a round
 * trip. When it disagrees, the 422 from the server wins and opens the same modal.
 */
export interface AttendanceReasonSchedule {
  timezone: string;
  workStartTime: string;
  workEndTime: string | null;
  lateGraceMinutes: number;
}

/**
 * Pre-submit estimate. Kept as a safety net for the case where the shift-today
 * fetch failed: the server still enforces the rule and its 422 opens the modal.
 */
export function needsAttendanceReason(action: "in" | "out", schedule: AttendanceReasonSchedule, now = new Date()) {
  const minutesOfDay = zonedParts(now, schedule.timezone).minutesOfDay;
  return needsReasonAt(
    action,
    { startTime: schedule.workStartTime, endTime: schedule.workEndTime, lateGraceMinutes: schedule.lateGraceMinutes },
    minutesOfDay,
  );
}
