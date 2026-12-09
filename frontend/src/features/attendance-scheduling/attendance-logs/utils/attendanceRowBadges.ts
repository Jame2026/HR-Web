/**
 * The status badges for one attendance row, in priority order.
 *
 * Extracted from the row component so the rules stay readable: holiday first, then
 * rest days, then the missing-punch cases, then late/early. Leave is deliberately
 * absent — it renders as its own coloured badge, which needs the leave type's colour.
 */
export interface AttendanceRowBadgeInput {
  status: string;
  date: string;
  todayYMD: string;
  hasClockIn: boolean;
  hasClockOut: boolean;
  isHoliday: boolean;
  isSunday: boolean;
  isSaturday: boolean;
  isOffScheduled: boolean;
  totalShiftHours: number;
  isLate: boolean;
  lateMinutes: number;
  isEarlyLeave: boolean;
  /** Minutes-from-midnight values, used to prefer the schedule over the stored field. */
  clockOutMin: number | null;
  scheduledEndMin: number | null;
  storedEarlyMinutes: number;
}

export interface AttendanceRowBadge {
  label: string;
  status: string;
}

export function attendanceRowBadges(input: AttendanceRowBadgeInput): AttendanceRowBadge[] {
  const {
    status, date, todayYMD, hasClockIn, hasClockOut, isHoliday, isSunday, isSaturday,
    isOffScheduled, totalShiftHours, isLate, lateMinutes, isEarlyLeave,
    clockOutMin, scheduledEndMin, storedEarlyMinutes,
  } = input;

  const badges: AttendanceRowBadge[] = [];
  const noPunches = !hasClockIn && !hasClockOut;
  const zeroShift = totalShiftHours === 0;

  if (isHoliday) {
    badges.push({ label: "Holiday", status: "IN_PROGRESS" });
  } else if ((status === "holiday" || isSunday || isOffScheduled) && noPunches && zeroShift) {
    // Calendar rows for rest days carry status "holiday"; only a real holiday is labelled Holiday.
    // A scheduled Sunday still needs punches, so it falls through to the rules below.
    badges.push({ label: "Day Off", status: "INACTIVE" });
  } else if (isSaturday && noPunches && zeroShift) {
    badges.push({ label: "Day Off", status: "INACTIVE" });
  } else if (noPunches) {
    badges.push(
      date > todayYMD
        ? { label: "Scheduled", status: "DRAFT" }
        // A scheduled working day with neither punch means both were missed.
        : { label: "No Clock in / No Clock Out", status: "ABSENT" },
    );
  } else if (!hasClockIn) {
    badges.push({ label: "No Clock in", status: "ABSENT" });
  } else if (!hasClockOut && date < todayYMD) {
    badges.push({ label: "No Clock Out", status: "ABSENT" });
  } else if (!hasClockOut && date === todayYMD) {
    badges.push({ label: "Working Now", status: "IN_PROGRESS" });
  } else if (status === "absent") {
    badges.push({ label: "Absent", status: "ABSENT" });
  } else {
    if (isLate) {
      badges.push({ label: `Late ${lateMinutes ? `${lateMinutes}m` : ""}`, status: "LATE" });
    }
    if (isEarlyLeave) {
      const measured = clockOutMin != null && scheduledEndMin != null && scheduledEndMin > clockOutMin
        ? scheduledEndMin - clockOutMin
        : storedEarlyMinutes;
      badges.push({ label: measured > 0 ? `Early ${measured}m` : "Early Check Out", status: "LATE" });
    }
    // A clean, complete attendance record needs no extra status badge.
  }

  return badges;
}
