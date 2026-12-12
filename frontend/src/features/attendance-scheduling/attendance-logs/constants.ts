export const STATUS_CONFIG: Record<
  string,
  { label: string; short: string; bg: string; text: string; border: string; icon: string; dot: string }
> = {
  ontime: {
    label: "Present",
    short: "OT",
    bg: "bg-emerald-700 dark:bg-emerald-800",
    text: "text-white",
    border: "border-emerald-800 dark:border-emerald-700",
    icon: "ri-checkbox-circle-line",
    dot: "bg-emerald-400",
  },
  early: {
    label: "Early Check Out",
    short: "E",
    bg: "bg-orange-50 dark:bg-orange-950/60",
    text: "text-orange-700 dark:text-orange-300",
    border: "border-orange-200 dark:border-orange-800/60",
    icon: "ri-logout-box-r-line",
    dot: "bg-orange-500",
  },
  late: {
    label: "Late Arrival",
    short: "L",
    bg: "bg-red-600 dark:bg-red-700",
    text: "text-white",
    border: "border-red-700 dark:border-red-600",
    icon: "ri-time-line",
    dot: "bg-red-400",
  },
  remote: {
    label: "Remote / WFH",
    short: "R",
    bg: "bg-sky-50 dark:bg-sky-950/60",
    text: "text-sky-700 dark:text-sky-300",
    border: "border-sky-200 dark:border-sky-800/60",
    icon: "ri-home-office-line",
    dot: "bg-sky-500",
  },
  half_day: {
    label: "Half Day",
    short: "H",
    bg: "bg-orange-50 dark:bg-orange-950/60",
    text: "text-orange-700 dark:text-orange-300",
    border: "border-orange-200 dark:border-orange-800/60",
    icon: "ri-sun-line",
    dot: "bg-orange-500",
  },
  absent: {
    label: "Absent",
    short: "A",
    bg: "bg-rose-50 dark:bg-rose-950/60",
    text: "text-rose-700 dark:text-rose-300",
    border: "border-rose-200 dark:border-rose-800/60",
    icon: "ri-close-circle-line",
    dot: "bg-rose-500",
  },
  holiday: {
    label: "Holiday / Off",
    short: "OFF",
    bg: "bg-blue-50 dark:bg-blue-950/60",
    text: "text-blue-700 dark:text-blue-300",
    border: "border-blue-200 dark:border-blue-800/60",
    icon: "ri-calendar-event-line",
    dot: "bg-blue-500",
  },
  // Days cleared by leave get their own status so they never read as "Absent".
  // The row itself is tinted with the leave type's own colour.
  leave: {
    label: "On Leave",
    short: "LV",
    bg: "bg-teal-50 dark:bg-teal-950/60",
    text: "text-teal-700 dark:text-teal-300",
    border: "border-teal-200 dark:border-teal-800/60",
    icon: "ri-calendar-check-line",
    dot: "bg-teal-500",
  },
  scheduled: {
    label: "Scheduled",
    short: "SCH",
    bg: "bg-muted",
    text: "text-foreground",
    border: "border-border",
    icon: "ri-calendar-check-line",
    dot: "bg-slate-400",
  },
  working: {
    label: "Working Now",
    short: "WORK",
    bg: "bg-sky-50 dark:bg-sky-950/60",
    text: "text-sky-700 dark:text-sky-300",
    border: "border-sky-200 dark:border-sky-800/60",
    icon: "ri-time-line",
    dot: "bg-sky-500",
  },
};

// Backward-compatibility alias for legacy records with status="present"
Object.defineProperty(STATUS_CONFIG, "present", {
  value: STATUS_CONFIG.ontime,
  enumerable: false,
  writable: true,
  configurable: true,
});

export function formatTime(t: string | null) {
  if (!t) return "—";
  const [h, m] = t.split(":");
  const hour = parseInt(h);
  const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${hour12}:${m} ${hour >= 12 ? "PM" : "AM"}`;
}

export function calcHours(clockIn: string | null, clockOut: string | null, hoursWorked?: number | string | null): string {
  return calcNetHours(clockIn, clockOut, null, null, hoursWorked);
}

export function calcHoursNum(clockIn: string | null, clockOut: string | null, hoursWorked?: number | string | null): number {
  const numHours = hoursWorked != null ? Number(hoursWorked) : null;
  if (numHours != null && !isNaN(numHours) && numHours > 0) {
    return +numHours.toFixed(2);
  }
  if (!clockIn || !clockOut) return 0;
  const [ih, im] = clockIn.split(":").map(Number);
  const [oh, om] = clockOut.split(":").map(Number);
  const inMin = ih * 60 + im;
  const outMin = oh * 60 + om;
  let mins = outMin - inMin;
  if (mins < 0) mins += 24 * 60;
  // Deduct 1 hour (12:00 - 13:00) lunch break if attendance spans across lunch
  if (inMin < 12 * 60 && outMin > 13 * 60 && mins > 60) {
    mins -= 60;
  }
  return +(mins / 60).toFixed(2);
}

export function calcNetHours(
  clockIn: string | null,
  clockOut: string | null,
  breakOut?: string | null,
  breakIn?: string | null,
  hoursWorked?: number | string | null
): string {
  const numHours = hoursWorked != null ? Number(hoursWorked) : null;
  if (numHours != null && !isNaN(numHours) && numHours > 0) {
    const h = Math.floor(numHours);
    const m = Math.round((numHours - h) * 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  if (!clockIn || !clockOut) return "—";

  if (breakOut && breakIn) {
    const [ih, im] = clockIn.split(":").map(Number);
    const [boh, bom] = breakOut.split(":").map(Number);
    const [bih, bim] = breakIn.split(":").map(Number);
    const [oh, om] = clockOut.split(":").map(Number);
    const m1 = Math.max(0, boh * 60 + bom - (ih * 60 + im));
    const m2 = Math.max(0, oh * 60 + om - (bih * 60 + bim));
    const total = m1 + m2;
    return `${Math.floor(total / 60)}h ${total % 60}m`;
  }

  const [ih, im] = clockIn.split(":").map(Number);
  const [oh, om] = clockOut.split(":").map(Number);
  const inMin = ih * 60 + im;
  const outMin = oh * 60 + om;
  let span = outMin - inMin;
  if (span < 0) span += 24 * 60;

  // Deduct 1 hour (12:00 - 13:00) lunch break if attendance spans across lunch
  if (inMin < 12 * 60 && outMin > 13 * 60 && span > 60) {
    span -= 60;
  }
  if (span <= 0) return "0h";
  return `${Math.floor(span / 60)}h ${span % 60}m`;
}

export function parseTimeToMinutes(tStr?: string | null): number | null {
  if (!tStr) return null;
  const clean = tStr.trim().split("T").at(-1) || "";
  const is12Hour = /pm|am/i.test(clean);
  if (is12Hour) {
    const parts = clean.match(/(\d+):(\d+)(?::(\d+))?\s*(am|pm)/i);
    if (parts) {
      let h = parseInt(parts[1], 10);
      const m = parseInt(parts[2], 10);
      const isPM = parts[4].toLowerCase() === "pm";
      if (isPM && h < 12) h += 12;
      if (!isPM && h === 12) h = 0;
      return h * 60 + m;
    }
  }
  const [h, m] = clean.split(":").map(Number);
  if (!isNaN(h) && !isNaN(m)) {
    return h * 60 + m;
  }
  return null;
}

export const initials = (first?: string, last?: string) =>
  `${first?.[0] || ""}${last?.[0] || ""}`.toUpperCase();
