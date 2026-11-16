import { zonedParts } from "@/lib/date";

export type AttendanceReasonAction = "late-in" | "early-out";

export interface AttendanceReasonSchedule {
  timezone: string;
  workStartTime: string;
  workEndTime: string | null;
  lateGraceMinutes: number;
}

export function needsAttendanceReason(action: "in" | "out", schedule: AttendanceReasonSchedule, now = new Date()) {
  const minutes = zonedParts(now, schedule.timezone).minutesOfDay;
  const time = action === "in" ? schedule.workStartTime : schedule.workEndTime;
  if (!time) return false;
  const [hour, minute] = time.split(":").map(Number);
  const scheduledMinutes = hour * 60 + minute;
  return action === "in"
    ? minutes > scheduledMinutes + schedule.lateGraceMinutes
    : minutes < scheduledMinutes;
}
