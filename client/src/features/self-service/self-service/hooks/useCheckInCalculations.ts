import { useMemo } from "react";
import { addDaysYMD, zonedDayOfWeek, zonedParts, zonedTimeToInstant } from "@/lib/date";
import { computeHoursWorked } from "@/lib/workSchedule";
import type { AttendanceRecord } from "../types";
import { calcRecordMinutes } from "../selfServiceUtils";

interface UseCheckInCalculationsProps {
  records: AttendanceRecord[];
  todayRecord: AttendanceRecord | null;
  currentTime: Date;
  today: string;
  scheduleSettings: {
    timezone: string;
    earlyLeaveGraceMinutes: number;
    breakStartTime: string;
    breakEndTime: string;
  };
  workStartTime: string;
  workEndTime: string | null;
  breakStartTime?: string;
  breakEndTime?: string;
}

export function useCheckInCalculations({
  records,
  todayRecord,
  currentTime,
  today,
  scheduleSettings,
  workStartTime,
  workEndTime,
  breakStartTime,
  breakEndTime,
}: UseCheckInCalculationsProps) {
  const isCheckedIn = !!todayRecord?.clock_in;
  const isCheckedOut = !!(todayRecord?.clock_in && todayRecord?.clock_out);

  const isSaturday = zonedDayOfWeek(currentTime, scheduleSettings.timezone) === 6;
  const defaultEndMin = isSaturday ? 12 * 60 : 17 * 60; // 12:00 PM Sat, 5:00 PM Mon-Fri

  const endMinutes = (() => {
    if (workEndTime) {
      const [endH, endM] = workEndTime.split(":").map(Number);
      return endH * 60 + endM;
    }
    return defaultEndMin;
  })();

  const currentMinutes = zonedParts(currentTime, scheduleSettings.timezone).minutesOfDay;
  const rawEarlyMinutes = Math.max(0, endMinutes - currentMinutes);
  const isShiftEnded = currentMinutes >= endMinutes;
  const grace = scheduleSettings.earlyLeaveGraceMinutes ?? 15;
  const isWithinEndGrace = !isShiftEnded && rawEarlyMinutes > 0 && rawEarlyMinutes <= grace;
  const earlyCheckoutMinutesNow = (!isCheckedIn || isCheckedOut || isShiftEnded || isWithinEndGrace) ? 0 : rawEarlyMinutes;
  const isEarlyCheckoutNow = earlyCheckoutMinutesNow > 0;

  const presentCount = records.filter(
    (r) => r.status === "ontime" || r.status === "present" || r.status === "late"
  ).length;
  const lateCount = records.filter((r) => r.status === "late").length;
  const earlyLeaveCount = records.filter(
    (r) => (r.early_leave_minutes || 0) > 0
  ).length;
  const absentCount = records.filter((r) => r.status === "absent").length;
  const effectiveBreakStart = breakStartTime || scheduleSettings.breakStartTime || "12:00";
  const effectiveBreakEnd = breakEndTime || scheduleSettings.breakEndTime || "13:00";

  const totalMinutes = records.reduce((s, r) => {
    const numHours = r.hours_worked != null ? Number(r.hours_worked) : null;
    if (numHours != null && !isNaN(numHours) && numHours > 0) {
      return s + Math.round(numHours * 60);
    }
    if (r.clock_in && r.clock_out) {
      return s + calcRecordMinutes(r.clock_in, r.clock_out, effectiveBreakStart, effectiveBreakEnd);
    }
    return s;
  }, 0);
  const totalHours = totalMinutes / 60;
  const totalHoursFormatted = totalMinutes > 0
    ? `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`
    : "0h";

  const daysWithHours = records.filter(
    (r) => (r.clock_in && r.clock_out) || (r.hours_worked || 0) > 0
  ).length;
  const avgHours = daysWithHours > 0 ? totalHours / daysWithHours : 0;
  const punctuality = presentCount > 0 ? Math.round(((presentCount - lateCount) / presentCount) * 100) : 0;

  const elapsedHours = (() => {
    if (!isCheckedIn || isCheckedOut || !todayRecord?.clock_in) return 0;
    const [ciH, ciM, ciS] = todayRecord.clock_in.split(":").map(Number);
    const start = zonedTimeToInstant(today, ciH, ciM, ciS, scheduleSettings.timezone);
    const effectiveBreakStart = breakStartTime || scheduleSettings.breakStartTime;
    const effectiveBreakEnd = breakEndTime || scheduleSettings.breakEndTime;
    return computeHoursWorked(start, currentTime, effectiveBreakStart, effectiveBreakEnd);
  })();

  const shiftProgress = (() => {
    if (!workEndTime) return null;
    const [sh, sm] = workStartTime.split(":").map(Number);
    const [eh, em] = workEndTime.split(":").map(Number);
    const start = sh * 60 + sm;
    const end = eh * 60 + em;
    if (end <= start) return null;
    const nowMin = zonedParts(currentTime, scheduleSettings.timezone).minutesOfDay;
    return Math.min(100, Math.max(0, ((nowMin - start) / (end - start)) * 100));
  })();

  const last7Days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysYMD(today, -i)), [today]);

  return {
    isCheckedIn,
    isCheckedOut,
    earlyCheckoutMinutesNow,
    isEarlyCheckoutNow,
    isShiftEnded,
    isWithinEndGrace,
    rawEarlyMinutes,
    presentCount,
    lateCount,
    earlyLeaveCount,
    absentCount,
    totalHours,
    totalHoursFormatted,
    daysWithHours,
    avgHours,
    punctuality,
    elapsedHours,
    shiftProgress,
    past7Days: last7Days,
  };
}
