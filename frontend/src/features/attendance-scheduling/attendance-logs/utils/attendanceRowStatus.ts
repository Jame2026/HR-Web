import type { AttendanceRecord, AttendanceScheduleOverride } from "../types";
import type { Holiday } from "@/features/leave-holidays";
import type { ManagedShift } from "../components/shifts-manager/types";
import type { ScheduleTemplate } from "@/features/attendance-scheduling/schedule-templates/types";
import { resolveRecordSchedule } from "./scheduleDisplayUtils";
import type { ResolvedShiftSchedule } from "./scheduleTypes";
import { attendanceTiming } from "./attendanceTiming";
import { attendanceRowBadges } from "./attendanceRowBadges";
import { parseTimeToMinutes } from "../constants";
import { clockedInDuringLeave as isClockedInDuringLeave } from "../services/attendanceLeaveIndex";
import { outsideCheckoutDetails } from "../outsideCheckoutDetails";

type ScheduleWindow = ResolvedShiftSchedule["windows"][number];

export interface AttendanceRowStatusContext {
  shifts?: ManagedShift[];
  scheduleTemplates?: ScheduleTemplate[];
  scheduleOverride?: AttendanceScheduleOverride;
  holidayMap?: Map<string, Holiday>;
  todayYMD: string;
}

function resolveWindowEdges(windows: ScheduleWindow[] | undefined) {
  if (!windows || windows.length === 0) return { firstWindow: null, lastWindow: null };
  return { firstWindow: windows[0], lastWindow: windows.at(-1) ?? null };
}

function weekdayOf(date: string) {
  return new Date(`${date}T00:00:00`).getDay();
}

export function resolveAttendanceRowStatus(r: AttendanceRecord, context: AttendanceRowStatusContext) {
  const { shifts = [], scheduleTemplates = [], scheduleOverride, holidayMap, todayYMD } = context;
  const emp = r.employees;
  const schedule = resolveRecordSchedule(r, emp, shifts, scheduleTemplates, scheduleOverride);
  const { shiftTitle, windows, totalShiftHours, lateGraceMinutes, earlyLeaveGraceMinutes, lateCountMode } = schedule;
  const hasClockIn = Boolean(r.clock_in);
  const hasClockOut = Boolean(r.clock_out);
  const holiday = holidayMap?.get(r.date);
  const isSunday = weekdayOf(r.date) === 0;
  const isSaturday = weekdayOf(r.date) === 6;
  const isOffScheduled = shiftTitle.includes("OFF") || totalShiftHours === 0;

  const { firstWindow, lastWindow } = resolveWindowEdges(windows);
  const { isLate, lateMinutes, isEarlyLeave, earlyMinutes, clockOutMin, scheduledEndMin } = attendanceTiming({
    start: firstWindow ? parseTimeToMinutes(firstWindow.time_in) : null,
    end: lastWindow ? parseTimeToMinutes(lastWindow.time_out) : null,
    clockIn: parseTimeToMinutes(r.clock_in), clockOut: parseTimeToMinutes(r.clock_out),
    lateGrace: lateGraceMinutes ?? (r.work_location as any)?.late_grace_minutes ?? (emp?.branches as any)?.late_grace_minutes,
    earlyGrace: earlyLeaveGraceMinutes ?? (r.work_location as any)?.early_leave_grace_minutes ?? (emp?.branches as any)?.early_leave_grace_minutes,
    lateCountMode, lateExempt: r.late_exempt,
    storedLate: r.late_minutes, storedEarly: r.early_leave_minutes || 0, status: r.status, isOff: isOffScheduled,
  });

  const leave = r.leave ?? null;
  const clockedInDuringLeave = isClockedInDuringLeave(leave, hasClockIn || hasClockOut);
  const badges = leave ? [] : attendanceRowBadges({
    status: r.status,
    date: r.date,
    todayYMD,
    hasClockIn,
    hasClockOut,
    isHoliday: Boolean(holiday),
    isSunday,
    isSaturday,
    isOffScheduled,
    totalShiftHours,
    isLate,
    lateMinutes,
    isEarlyLeave,
    clockOutMin,
    scheduledEndMin,
    storedEarlyMinutes: earlyMinutes,
    earlyMinutes,
    isOutsideCheckoutOnly: !hasClockIn && Boolean(outsideCheckoutDetails(r)),
  });

  const isDayOff = badges.some((badge) => badge.label === "Day Off");
  const isHolidayRow = Boolean(holiday) || badges.some((badge) => badge.label === "Holiday");

  return {
    schedule,
    hasClockIn,
    hasClockOut,
    holiday,
    isSunday,
    leave,
    clockedInDuringLeave,
    badges,
    isDayOff,
    isHolidayRow,
    isNonWorkingDay: isDayOff || isHolidayRow,
  };
}
