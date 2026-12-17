import type { AttendanceRecord } from "../types";
import type { AttendanceRowBadge } from "../utils/attendanceRowBadges";
import type { MissionDayEntry } from "../services/attendanceMissionDays";

const MISSING_PUNCH_TEXT: Record<string, string> = {
  "No Clock in / No Clock Out": "MISS: No Clock in / No Clock Out",
  "No Clock in": "MISS: No Clock in",
  "No Clock Out": "MISS: No Clock Out",
};

function badgeText(label: string): string {
  const timing = /^(Late|Early):\s*(.*)$/.exec(label);
  if (timing) return `${timing[1].toUpperCase()}: ${timing[2]}`;
  return MISSING_PUNCH_TEXT[label] ?? label;
}

function leaveText(leave: NonNullable<AttendanceRecord["leave"]>, clockedInDuringLeave: boolean): string {
  const code = (leave.typeCode || leave.typeName).toUpperCase();
  const detail = [
    leave.portion === "FULL" ? "" : `(${leave.portion})`,
    leave.reason?.trim() || leave.typeName,
  ].filter(Boolean).join(" ");
  const pending = leave.status === "approved" ? "" : " (Waiting for approval)";
  const punchWarning = clockedInDuringLeave && leave.portion === "FULL" ? " | Clocked in during leave" : "";
  return `${code}: ${detail}${pending}${punchWarning}`;
}

function missionText(mission: MissionDayEntry): string {
  const time = mission.fromTime && mission.toTime && mission.missionFor !== "daily" ? ` (${mission.fromTime} - ${mission.toTime})` : "";
  const pending = mission.status === "approved" ? "" : " (Waiting for approval)";
  return `${mission.typeCode}: ${mission.title}${time}${pending}`;
}

export interface AttendanceExportStatusInput {
  date: string;
  todayYMD: string;
  leave: AttendanceRecord["leave"] | null;
  clockedInDuringLeave: boolean;
  mission: MissionDayEntry | null;
  badges: AttendanceRowBadge[];
  isDayOff: boolean;
  isHolidayRow: boolean;
}

export function attendanceExportStatus(input: AttendanceExportStatusInput): string {
  if (input.leave) return leaveText(input.leave, input.clockedInDuringLeave);
  if (input.mission) return missionText(input.mission);
  if (input.isDayOff) return "Not Working";
  if (input.isHolidayRow) return "Holiday";
  if (input.date <= input.todayYMD && input.badges.length > 0) return input.badges.map((badge) => badgeText(badge.label)).join(", ");
  return "—";
}

export function nonWorkingScheduleTitle(isDayOff: boolean, isHolidayRow: boolean, holidayName: string | undefined): string | null {
  if (isDayOff) return "OFF - Day Off";
  if (isHolidayRow) return `OFF - ${holidayName?.trim() || "Holiday"}`;
  return null;
}
