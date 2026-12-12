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
  /** The day's only punch is an outside checkout: no check-in, checkout away from the office. */
  isOutsideCheckoutOnly: boolean;
  scheduledEndMin: number | null;
  storedEarlyMinutes: number;
  /** Counted minutes after the configured early checkout grace period. */
  earlyMinutes?: number;
}

export interface AttendanceRowBadge {
  label: string;
  status: string;
}

// Calendar rows for rest days carry status "holiday" too; the caller's isHoliday flag is the real one.
function isRestDayWithNoWork(
  status: string,
  isSunday: boolean,
  isOffScheduled: boolean,
  noPunches: boolean,
  zeroShift: boolean
): boolean {
  return (status === "holiday" || isSunday || isOffScheduled) && noPunches && zeroShift;
}

function resolveMissingPunchBadge(date: string, todayYMD: string): AttendanceRowBadge {
  if (date > todayYMD) return { label: "Scheduled", status: "DRAFT" };
  return { label: "No Clock in / No Clock Out", status: "ABSENT" };
}

function resolveLateBadge(lateMinutes: number): AttendanceRowBadge {
  return { label: `Late: ${lateMinutes} min`, status: "LATE" };
}

function resolveEarlyLeaveMinutes(
  clockOutMin: number | null,
  scheduledEndMin: number | null,
  storedEarlyMinutes: number
): number {
  if (clockOutMin != null && scheduledEndMin != null && scheduledEndMin > clockOutMin) {
    return scheduledEndMin - clockOutMin;
  }
  return storedEarlyMinutes;
}

function resolveEarlyBadge(
  clockOutMin: number | null,
  scheduledEndMin: number | null,
  storedEarlyMinutes: number,
  countedMinutes?: number,
): AttendanceRowBadge {
  const measured = countedMinutes ?? resolveEarlyLeaveMinutes(clockOutMin, scheduledEndMin, storedEarlyMinutes);
  const label = measured > 0 ? `Early: ${measured} min` : "Early Check Out";
  return { label, status: "LATE" };
}

function resolveLateAndEarlyBadges(input: AttendanceRowBadgeInput): AttendanceRowBadge[] {
  const badges: AttendanceRowBadge[] = [];
  if (input.isLate) badges.push(resolveLateBadge(input.lateMinutes));
  if (input.isEarlyLeave) {
    badges.push(resolveEarlyBadge(input.clockOutMin, input.scheduledEndMin, input.storedEarlyMinutes, input.earlyMinutes));
  }
  return badges;
}

export function attendanceRowBadges(input: AttendanceRowBadgeInput): AttendanceRowBadge[] {
  const {
    status, date, todayYMD, hasClockIn, hasClockOut, isHoliday, isSunday, isSaturday,
    isOffScheduled, totalShiftHours, isOutsideCheckoutOnly,
  } = input;

  const noPunches = !hasClockIn && !hasClockOut;
  const zeroShift = totalShiftHours === 0;
  const isRestDay = isRestDayWithNoWork(status, isSunday, isOffScheduled, noPunches, zeroShift);

  if (isHoliday) return [{ label: "Holiday", status: "IN_PROGRESS" }];
  if (isRestDay) return [{ label: "Day Off", status: "INACTIVE" }];
  if (isSaturday && noPunches && zeroShift) return [{ label: "Day Off", status: "INACTIVE" }];
  // Checked out away from the office without punching in: the day is accounted for,
  // so it must not read as a missing punch. Reported as worked, not absent.
  if (isOutsideCheckoutOnly) return [{ label: "Outside Checkout", status: "PRESENT" }];
  if (noPunches) return [resolveMissingPunchBadge(date, todayYMD)];
  if (!hasClockIn) return [{ label: "No Clock in", status: "ABSENT" }];
  if (!hasClockOut && date <= todayYMD) return [
    ...(input.isLate ? [resolveLateBadge(input.lateMinutes)] : []),
    { label: "Error: No Clock Out", status: "ABSENT" },
  ];
  if (status === "absent") return [{ label: "Absent", status: "ABSENT" }];

  return resolveLateAndEarlyBadges(input);
}
