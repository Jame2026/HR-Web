import type { AttendanceRecord, Employee, WorkLocation } from "../../types";

export interface TimeRequestRowItem {
  id: string;
  date: string;
  schedule: string;
  originalClockIn: string;
  originalClockOut: string;
  newClockIn: string;
  newClockOut: string;
  remark: string;
  workLocationId?: string;
  originalWorkLocationId?: string;
  clockInRemark?: string;
  clockOutRemark?: string;
  clockInEnabled?: boolean;
  clockOutEnabled?: boolean;
  resolvedSchedule?: TimeRequestSchedule | null;
}

/** Default site for logging: the employee's assigned location or an unambiguous site in their branch. */
export function getDefaultLogSiteId(employee: Employee | null, sites: WorkLocation[]): string {
  if (employee?.default_work_location_id) return employee.default_work_location_id;

  const siteName = employee?.site?.trim().toLowerCase();
  if (!siteName) return "";

  const matches = sites.filter(site => site.branch_id === employee?.branch_id && site.name.trim().toLowerCase() === siteName);
  return matches.length === 1 ? matches[0].id : "";
}

/** Schedule defaults are suggestions; only existing punches or saved choices enable a section. */
export function isRequestedPunchEnabled(row: TimeRequestRowItem, direction: "in" | "out"): boolean {
  if (row.resolvedSchedule?.pending?.[direction]) return false;
  const enabled = direction === "in" ? row.clockInEnabled : row.clockOutEnabled;
  const original = direction === "in" ? row.originalClockIn : row.originalClockOut;
  return enabled ?? Boolean(original && original !== "N/A");
}

/** "HH:mm" as 12-hour time, or N/A. */
export function formatRequestedPunch(value: string): string {
  if (!value) return "N/A";
  const [hour, minute] = value.split(":");
  const hours = Number(hour);
  return `${hours % 12 || 12}:${minute} ${hours >= 12 ? "PM" : "AM"}`;
}

/** Keep punch-specific remarks in the existing request remark field. */
export function getRequestedPunchRemarks(row: TimeRequestRowItem): string {
  return [
    row.remark.trim(),
    row.newClockIn && row.clockInRemark?.trim() ? `Clock In: ${row.clockInRemark.trim()}` : "",
    row.newClockOut && row.clockOutRemark?.trim() ? `Clock Out: ${row.clockOutRemark.trim()}` : "",
  ].filter(Boolean).join("\n");
}

/**
 * Match browse values against a case-insensitive CSV filter, optionally treating all as
 * unrestricted.
 */
export function matchesBrowseFilter(filter: string, values: string[], allIsUnfiltered = true): boolean {
  if (!filter || (allIsUnfiltered && filter === "all")) return true;
  const allowed = filter.split(",").map((value) => value.trim().toLowerCase());
  return values.some((value) => allowed.includes(value.toLowerCase()));
}

/**
 * Extract HH:mm from a clock or ISO string; use N/A for missing punches.
 */
export const formatClockTimeString = (raw: string | null | undefined): string => {
    if (!raw) return "N/A";
    let s = raw;
    if (s.includes("T")) {
      s = s.split("T")[1];
    }
    return s.slice(0, 5);
  };

export type BrowseLog = AttendanceRecord & {
  browse_schedule?: TimeRequestSchedule;
  shift_info?: ReturnType<typeof getShiftDetailsForDate>;
  disabled?: boolean;
};

export interface TimeRequestSchedule {
  pending?: { in: string | null; out: string | null };
  startTime: string; endTime: string; breakStart: string; breakEnd: string;
  isOff: boolean; overnight: boolean;
  lateGrace?: number;
  lateCountMode?: string;
  /** Leave on that day, when the schedule comes from the Time Request schedule endpoint. */
  leave?: import("../../types").AttendanceRecord["leave"];
  isHoliday?: boolean;
}

/** Preview the same grace threshold and overnight timeline used during approval. */
export function getRequestedCheckInStatus(row: TimeRequestRowItem): "Present" | "Late" | null {
  return getRequestedCheckInPreview(row)?.status ?? null;
}

/** Present or Late preview for a requested clock-in against the schedule, handling overnight shifts. */
export function getRequestedCheckInPreview(row: TimeRequestRowItem): { status: "Present" | "Late"; lateMinutes: number } | null {
  const schedule = row.resolvedSchedule;
  if (!row.newClockIn || !schedule?.startTime || schedule.isOff) return null;
  const minutes = (time: string) => { const [hour, minute] = time.split(":").map(Number); return hour * 60 + minute; };
  const start = minutes(schedule.startTime);
  let actual = minutes(row.newClockIn);
  if (schedule.overnight && actual < start - 720) actual += 1440;
  const late = Math.max(0, Math.floor(actual - start));
  const grace = schedule.lateGrace ?? 0;
  const isLate = late > grace;
  return {
    status: isLate ? "Late" : "Present",
    lateMinutes: isLate ? (schedule.lateCountMode === "after_grace" ? Math.max(0, late - grace) : late) : 0,
  };
}

/**
 * Build defaults and net hours from the server schedule; leave OFF or unavailable times empty.
 */
export const getShiftDetailsForDate = (_dateStr: string, schedule?: TimeRequestSchedule | null) => {
  const defaultIn = schedule && !schedule.isOff ? schedule.startTime : "";
  const defaultOut = schedule && !schedule.isOff ? schedule.endTime : "";
  /**
   * Convert HH:mm to minutes for schedule arithmetic.
   */
  const minutes = (value: string) => { const [h, m] = value.split(":").map(Number); return h * 60 + m; };
  let hours = 0;
  if (defaultIn && defaultOut && schedule) {
    const start = minutes(defaultIn);
    const end = minutes(defaultOut) + (schedule.overnight ? 1440 : 0);
    /**
     * Move after-midnight breaks onto the overnight schedule timeline.
     */
    const normalizeBreak = (value: string) => {
      const raw = minutes(value);
      return schedule.overnight && raw < start ? raw + 1440 : raw;
    };
    const breakStart = normalizeBreak(schedule.breakStart);
    let breakEnd = normalizeBreak(schedule.breakEnd);
    if (schedule.overnight && breakEnd < breakStart) breakEnd += 1440;
    hours = Number(((end - start - Math.max(0, Math.min(end, breakEnd) - Math.max(start, breakStart))) / 60).toFixed(2));
  }
  return {
    resolvedSchedule: schedule || null,
    title: !schedule ? "Schedule unavailable" : schedule.isOff ? "OFF" : `${defaultIn} - ${defaultOut}`,
    defaultIn, defaultOut, hours,
    badges: defaultIn && defaultOut ? [
      { label: `${defaultIn} - ${defaultOut}`, color: "bg-[#00a896]" },
      { label: `${hours.toFixed(2)} Hours`, color: "bg-[#06b6d4]" },
    ] : [],
  };
};
