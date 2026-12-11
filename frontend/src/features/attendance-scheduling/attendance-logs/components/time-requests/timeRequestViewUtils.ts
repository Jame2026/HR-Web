export interface TimeRequestRowItem {
  id: string;
  date: string;
  schedule: string;
  originalClockIn: string;
  originalClockOut: string;
  newClockIn: string;
  newClockOut: string;
  remark: string;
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

export interface TimeRequestSchedule {
  startTime: string; endTime: string; breakStart: string; breakEnd: string;
  isOff: boolean; overnight: boolean;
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
    title: !schedule ? "Schedule unavailable" : schedule.isOff ? "OFF" : `${defaultIn} - ${defaultOut}`,
    defaultIn, defaultOut, hours,
    badges: defaultIn && defaultOut ? [
      { label: `${defaultIn} - ${defaultOut}`, color: "bg-[#00a896]" },
      { label: `${hours.toFixed(2)} Hours`, color: "bg-[#06b6d4]" },
    ] : [],
  };
};
