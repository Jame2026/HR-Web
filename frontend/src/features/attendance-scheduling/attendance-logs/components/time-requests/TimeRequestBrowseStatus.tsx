import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { todayYMD } from "@/lib/date";
import type { AttendanceRecord } from "../../types";
import { parseTimeToMinutes } from "../../constants";
import { attendanceTiming } from "../../utils/attendanceTiming";
import { attendanceRowBadges } from "../../utils/attendanceRowBadges";
import { clockedInDuringLeave } from "../../services/attendanceLeaveIndex";
import { outsideCheckoutDetails } from "../../outsideCheckoutDetails";
import { AttendanceStatusCell } from "../AttendanceStatusCell";
import type { TimeRequestSchedule } from "./timeRequestViewUtils";

/**
 * Same status as the Attendance Logs table (leave, day off, missing punches, late/early),
 * computed from the day's resolved Time Request schedule.
 */
export function TimeRequestBrowseStatus({ log, schedule, hours }: Readonly<{
  log: AttendanceRecord; schedule?: TimeRequestSchedule | null; hours: number;
}>) {
  const $ui = useAppUiText();
  const today = todayYMD();
  const hasClockIn = Boolean(log.clock_in);
  const hasClockOut = Boolean(log.clock_out);
  const weekday = new Date(`${log.date}T00:00:00`).getDay();
  const isOff = Boolean(schedule?.isOff) || hours === 0;
  const timing = attendanceTiming({
    start: schedule && !schedule.isOff ? parseTimeToMinutes(schedule.startTime) : null,
    end: schedule && !schedule.isOff ? parseTimeToMinutes(schedule.endTime) : null,
    clockIn: parseTimeToMinutes(log.clock_in), clockOut: parseTimeToMinutes(log.clock_out),
    lateGrace: schedule?.lateGrace, lateCountMode: schedule?.lateCountMode === "after_grace" ? "after_grace" : "from_start",
    lateExempt: log.late_exempt, storedLate: log.late_minutes, storedEarly: log.early_leave_minutes || 0,
    status: log.status, isOff,
  });
  const leave = log.leave ?? schedule?.leave ?? null;
  const badges = leave ? [] : attendanceRowBadges({
    status: log.status, date: log.date, todayYMD: today, hasClockIn, hasClockOut,
    isHoliday: Boolean(schedule?.isHoliday) || (log.status === "holiday" && !isOff), isSunday: weekday === 0, isSaturday: weekday === 6,
    isOffScheduled: isOff, totalShiftHours: hours,
    isLate: timing.isLate, lateMinutes: timing.lateMinutes, isEarlyLeave: timing.isEarlyLeave,
    clockOutMin: timing.clockOutMin, scheduledEndMin: timing.scheduledEndMin,
    storedEarlyMinutes: timing.earlyMinutes, earlyMinutes: timing.earlyMinutes,
    isOutsideCheckoutOnly: !hasClockIn && Boolean(outsideCheckoutDetails(log)),
  });
  return <div className="flex flex-col items-start gap-1">
    <AttendanceStatusCell leave={leave} hasPunchDuringLeave={clockedInDuringLeave(leave, hasClockIn || hasClockOut)}
      date={log.date} todayYMD={today} badges={badges} $ui={$ui} />
  </div>;
}
