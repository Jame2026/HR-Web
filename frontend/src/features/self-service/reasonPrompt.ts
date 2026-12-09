/**
 * Reading the server's missing-reason rejection, plus the wording helpers.
 *
 * Deliberately free of path aliases and of any time-zone logic, so this can be
 * unit tested directly and reused anywhere. The server (shift-window.ts) owns the
 * rule; everything here only interprets its answer.
 */

export type AttendanceReasonAction = "late-in" | "early-out";

/** The 422 codes the server returns when a reason is missing. */
export type ReasonRequiredCode = "LATE_REASON_REQUIRED" | "EARLY_CHECKOUT_REASON_REQUIRED";

export interface ReasonRequiredDetails {
  code: ReasonRequiredCode;
  shiftStart?: string;
  shiftEnd?: string;
  minutesLate?: number;
  minutesEarly?: number;
  graceMinutes?: number;
}

/** The server's answer to GET /attendance/my-shift-today. */
export interface ShiftToday {
  date: string;
  timezone: string;
  /** False on an OFF day or when no template/site/default produced a shift. */
  hasShift: boolean;
  isOff: boolean;
  scheduleSource: "assignment" | "template" | "site" | "default";
  shiftStart: string | null;
  shiftEnd: string | null;
  overnight: boolean;
  graceMinutes: number;
  serverTime: string;
  late: { required: boolean; minutes: number; message: string | null };
  early: { required: boolean; minutes: number; message: string | null };
  clockIn: string | null;
  clockOut: string | null;
}

interface ReasonError {
  statusCode?: number;
  status?: number;
  details?: unknown;
  message?: string;
}

function fallbackMessage(code: ReasonRequiredCode, details?: ReasonRequiredDetails) {
  if (code === "LATE_REASON_REQUIRED") {
    return `You are ${details?.minutesLate ?? "several"} minutes late for your shift. Please enter a reason.`;
  }
  return `You are checking out ${details?.minutesEarly ?? "several"} minutes before your shift ends. Please enter a reason.`;
}

/**
 * Reads a missing-reason rejection off whatever the API client threw.
 * Returns null for every other failure, so real errors still surface as errors.
 */
export function readReasonRequired(
  error: unknown,
): { action: AttendanceReasonAction; message: string; details: ReasonRequiredDetails } | null {
  const candidate = error as ReasonError | null;
  const status = candidate?.statusCode ?? candidate?.status;
  if (status !== 422) return null;
  const details = candidate?.details as ReasonRequiredDetails | undefined;
  const code = details?.code;
  if (code !== "LATE_REASON_REQUIRED" && code !== "EARLY_CHECKOUT_REASON_REQUIRED") return null;
  return {
    action: code === "LATE_REASON_REQUIRED" ? "late-in" : "early-out",
    message: candidate?.message || fallbackMessage(code, details),
    details: details as ReasonRequiredDetails,
  };
}

/** "8:05 AM" from "08:05", so a message can name the shift the employee was given. */
export function clockLabel(value: string | null | undefined): string {
  if (!value) return "";
  const [h, m] = value.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return value;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/**
 * The rule, as pure arithmetic on minutes-of-day. The caller supplies "now" from
 * the company time zone, which keeps the comparison testable and identical to the
 * server: late is inclusive of the grace boundary, early has no grace at all.
 */
export function needsReasonAt(
  action: "in" | "out",
  shift: { startTime: string; endTime: string | null; lateGraceMinutes: number },
  minutesOfDay: number,
): boolean {
  const time = action === "in" ? shift.startTime : shift.endTime;
  if (!time) return false;
  const [hour, minute] = time.split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return false;
  const scheduled = hour * 60 + minute;
  return action === "in" ? minutesOfDay >= scheduled + shift.lateGraceMinutes : minutesOfDay < scheduled;
}
