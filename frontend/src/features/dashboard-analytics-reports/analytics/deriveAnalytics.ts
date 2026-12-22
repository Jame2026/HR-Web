/**
 * Pure aggregation for the Attendance Analytics dashboard.
 *
 * Deliberately a single module with no imports: `npm test` runs the .mjs suites
 * through plain node, which cannot resolve extensionless or aliased TS paths.
 * Same convention as outsideWorkDetails.ts and checkInFlow.ts.
 */

/* ------------------------------- formatting ------------------------------- */

/** "08:05:00" -> "8:05 AM". */
export function formatClock(time: string | null | undefined): string {
  if (!time) return "—";
  const [h, m] = time.split(":");
  const hour = parseInt(h, 10);
  if (Number.isNaN(hour)) return time;
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${m} ${hour >= 12 ? "PM" : "AM"}`;
}

/** Decimal hours between two clock times; overnight shifts roll forward. */
export function workedHours(clockIn: string | null, clockOut: string | null): number {
  if (!clockIn || !clockOut) return 0;
  const [ih, im] = clockIn.split(":").map(Number);
  const [oh, om] = clockOut.split(":").map(Number);
  if ([ih, im, oh, om].some((value) => !Number.isFinite(value))) return 0;
  let minutes = oh * 60 + om - (ih * 60 + im);
  if (minutes < 0) minutes += 24 * 60;
  return +(minutes / 60).toFixed(1);
}

/** 134 -> "2h 14m", 20 -> "20m", 0 -> "—". */
export function formatLateDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return "—";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

/** 7.5 -> "7h 30m", 0 -> "—". */
export function formatHours(decimalHours: number): string {
  if (!decimalHours || decimalHours <= 0) return "—";
  const totalMinutes = Math.round(decimalHours * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (!hours) return `${minutes}m`;
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

/** "2026-12-08" -> "8 Dec" (locale aware, stable across renders). */
export function shortDayLabel(ymd: string, locale: string): string {
  const parts = ymd.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return ymd;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString(locale, { day: "numeric", month: "short" });
}

/** "2026-12" -> "Dec 2026". */
export function monthLabel(ymd: string, locale: string): string {
  const parts = ymd.split("-").map(Number);
  if (parts.length < 2) return ymd;
  const date = new Date(parts[0], parts[1] - 1, 1);
  return date.toLocaleDateString(locale, { month: "short", year: "numeric" });
}

/** Percentage helper that never divides by zero. */
export function rateOf(numerator: number, denominator: number): number {
  if (!denominator || denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

/** First and last day of the month containing `reference`. */
export function monthBounds(reference: Date): { from: string; to: string } {
  const y = reference.getFullYear();
  const m = reference.getMonth();
  const ymd = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { from: ymd(new Date(y, m, 1)), to: ymd(new Date(y, m + 1, 0)) };
}

/* --------------------------------- status --------------------------------- */

export type AttendanceStatus = string;

const PRESENT_STATUSES = new Set(["ontime", "present", "remote", "wfh", "half_day"]);
const LATE_STATUSES = new Set(["late"]);
const ABSENT_STATUSES = new Set(["absent"]);

const STATUS_LABEL: Record<string, string> = {
  ontime: "on time",
  present: "on time",
  late: "late",
  absent: "absent",
  remote: "remote",
  wfh: "remote",
  half_day: "half day",
  holiday: "holiday",
};

export const isPresentStatus = (status: AttendanceStatus) => PRESENT_STATUSES.has(String(status));
export const isLateStatus = (status: AttendanceStatus) => LATE_STATUSES.has(String(status));
export const isAbsentStatus = (status: AttendanceStatus) => ABSENT_STATUSES.has(String(status));

/** "On time", "Late", "Absent"… for the status pill. */
export function statusLabel(status: AttendanceStatus): string {
  return STATUS_LABEL[String(status)] || String(status || "—");
}

/* --------------------------------- types ---------------------------------- */

/** One row from GET /analytics/attendance-records, as the API returns it. */
export interface RawAttendanceRow {
  id: number | string;
  employee_id: string | number | null;
  date: string;
  clock_in: string | null;
  clock_out: string | null;
  status: AttendanceStatus;
  late_minutes: number | null;
  notes: string | null;
  deleted_at: string | null;
  devices?: string[];
  employees: {
    first_name: string | null;
    last_name: string | null;
    employee_code: string | null;
    division?: string | null;
    department: string | null;
    role: string | null;
    branches: { name: string | null } | null;
  } | null;
}

/** A normalized attendance record used by every widget on the page. */
export interface AttendanceRecord {
  id: string;
  /** Employee UUID. Identity and navigation use this, never the display code. */
  employeeId: string;
  /** Human-facing employee code, shown in the table and exports. */
  employeeCode: string;
  employeeName: string;
  division: string;
  department: string;
  branch: string;
  devices: string[];
  date: string;
  clockIn: string | null;
  clockOut: string | null;
  /** Decimal hours, 0 when a punch is missing. */
  hours: number;
  lateMinutes: number;
  status: AttendanceStatus;
}

export interface AnalyticsFilters {
  dateFrom: string;
  dateTo: string;
  branchId: string;
  /** "" means every division. */
  division?: string;
  /** "" means every department. */
  department: string;
  /** "" means every device. */
  device?: string;
  /** "" means every employee; matches on name or employee code. */
  search?: string;
}

export interface AttendanceKpis {
  totalEmployees: number;
  presentToday: number;
  lateArrivals: number;
  absentEmployees: number;
}

/**
 * Subtitle for the Present / Late / Absent cards.
 *
 * The counts come from the newest day that actually has records, which is not
 * always today. Say so explicitly, otherwise "Present Today" reads as a claim
 * about the wall clock and looks wrong on a Monday, after a holiday, or when
 * the selected range ends in the past.
 *
 * @param latestDate newest recorded day, YYYY-MM-DD ("" when there are no rows)
 * @param today today's date, YYYY-MM-DD, in the viewer's timezone
 * @param locale BCP-47 tag used to format the day
 */
export function kpiDayLabel(latestDate: string, today: string, locale: string): string {
  if (!latestDate) return "";
  if (latestDate === today) return "Today";
  return shortDayLabel(latestDate, locale);
}

export interface TrendPoint {
  date: string;
  label: string;
  present: number;
  late: number;
  absent: number;
  rate: number;
}

export interface DistributionSlice {
  key: string;
  label: string;
  value: number;
  fill: string;
}

export interface DepartmentComparison {
  department: string;
  present: number;
  late: number;
  absent: number;
  rate: number;
}

export interface AttendanceException {
  id: string;
  employeeName: string;
  employeeCode: string;
  employeeId: string;
  department: string;
  date: string;
  kind: "late" | "absent" | "missingCheckout" | "early";
  detail: string;
}

export interface MonthlyComparison {
  currentLabel: string;
  previousLabel: string;
  currentRate: number;
  previousRate: number;
  delta: number;
  currentPresent: number;
  currentLate: number;
  currentAbsent: number;
  currentDays: number;
  previousDays: number;
}

export interface AnalyticsPayload {
  kpis: AttendanceKpis;
  overallRate: number;
  trend: TrendPoint[];
  distribution: DistributionSlice[];
  departments: DepartmentComparison[];
  exceptions: AttendanceException[];
  monthly: MonthlyComparison;
  records: AttendanceRecord[];
  /** True when the request failed; the page shows an error instead of zeros. */
  failed: boolean;
}

/* ------------------------------- derivation ------------------------------- */

const DISTRIBUTION_FILLS: Record<string, string> = {
  present: "hsl(var(--success))",
  late: "hsl(var(--warning))",
  absent: "hsl(var(--destructive))",
  halfDay: "hsl(var(--primary))",
};

/** "Khoeur Chem" from first/last name, tolerating either being null. */
function fullName(row: RawAttendanceRow): string {
  const name = [row.employees?.last_name, row.employees?.first_name].filter(Boolean).join(" ").trim();
  return name || "—";
}

export function toRecords(rows: RawAttendanceRow[]): AttendanceRecord[] {
  return rows.map((row) => ({
    id: String(row.id),
    employeeId: String(row.employee_id ?? ""),
    employeeCode: String(row.employees?.employee_code ?? "—"),
    employeeName: fullName(row),
    division: row.employees?.division || "—",
    department: row.employees?.department || "—",
    branch: row.employees?.branches?.name || "—",
    devices: Array.isArray(row.devices) ? row.devices : [],
    date: row.date,
    clockIn: row.clock_in,
    clockOut: row.clock_out,
    hours: workedHours(row.clock_in, row.clock_out),
    lateMinutes: row.late_minutes || 0,
    status: row.status,
  }));
}

/** Distinct days present in the data, newest first. */
function distinctDates(records: AttendanceRecord[]): string[] {
  return Array.from(new Set(records.map((record) => record.date))).sort((a, b) => b.localeCompare(a));
}

/**
 * Headline numbers. Presence is read from the newest day that actually has
 * records rather than from the wall clock, so the cards stay truthful when the
 * selected range ends yesterday or on a weekend.
 */
function buildKpis(records: AttendanceRecord[], latestDate: string) {
  const totalEmployees = new Set(records.map((record) => record.employeeId)).size;
  const dayRows = latestDate ? records.filter((record) => record.date === latestDate) : [];
  return {
    totalEmployees,
    presentToday: dayRows.filter((record) => isPresentStatus(record.status) || isLateStatus(record.status)).length,
    lateArrivals: dayRows.filter((record) => isLateStatus(record.status)).length,
    absentEmployees: dayRows.filter((record) => isAbsentStatus(record.status)).length,
  };
}

function buildTrend(records: AttendanceRecord[], dates: string[], locale: string): TrendPoint[] {
  return [...dates].reverse().map((date) => {
    const dayRows = records.filter((record) => record.date === date);
    const present = dayRows.filter((record) => isPresentStatus(record.status)).length;
    const late = dayRows.filter((record) => isLateStatus(record.status)).length;
    const absent = dayRows.filter((record) => isAbsentStatus(record.status)).length;
    return {
      date,
      label: shortDayLabel(date, locale),
      present,
      late,
      absent,
      // Late still counts as attendance; the rate measures who showed up.
      rate: rateOf(present + late, dayRows.length),
    };
  });
}

function buildDistribution(records: AttendanceRecord[]): DistributionSlice[] {
  const buckets = {
    // Half days get their own slice, so they must not also count as on time.
    present: records.filter(
      (record) =>
        isPresentStatus(record.status) &&
        !isLateStatus(record.status) &&
        String(record.status) !== "half_day",
    ).length,
    late: records.filter((record) => isLateStatus(record.status)).length,
    absent: records.filter((record) => isAbsentStatus(record.status)).length,
    halfDay: records.filter((record) => String(record.status) === "half_day").length,
  };
  const labelled: Array<{ key: keyof typeof buckets; label: string }> = [
    { key: "present", label: "On time" },
    { key: "late", label: "Late" },
    { key: "absent", label: "Absent" },
    { key: "halfDay", label: "Half day" },
  ];
  return labelled
    .map(({ key, label }) => ({ key, label, value: buckets[key], fill: DISTRIBUTION_FILLS[key] }))
    .filter((slice) => slice.value > 0);
}

function buildDepartments(records: AttendanceRecord[]): DepartmentComparison[] {
  const map = new Map<string, { present: number; late: number; absent: number; total: number }>();
  for (const record of records) {
    const key = record.department || "—";
    const bucket = map.get(key) ?? { present: 0, late: 0, absent: 0, total: 0 };
    bucket.total += 1;
    if (isLateStatus(record.status)) bucket.late += 1;
    else if (isPresentStatus(record.status)) bucket.present += 1;
    if (isAbsentStatus(record.status)) bucket.absent += 1;
    map.set(key, bucket);
  }
  return Array.from(map.entries())
    .map(([department, bucket]) => ({
      department,
      present: bucket.present,
      late: bucket.late,
      absent: bucket.absent,
      rate: rateOf(bucket.present + bucket.late, bucket.total),
    }))
    .sort((a, b) => b.rate - a.rate || a.department.localeCompare(b.department))
    .slice(0, 8);
}

/** Late arrivals, absences and missing punches, newest first. */
function buildExceptions(records: AttendanceRecord[], dates: string[]): AttendanceException[] {
  const latestDate = dates[0] ?? "";
  const found: AttendanceException[] = [];

  for (const record of records) {
    const base = {
      id: record.id,
      employeeName: record.employeeName,
      employeeCode: record.employeeCode,
      employeeId: record.employeeId,
      department: record.department,
      date: record.date,
    };
    if (isAbsentStatus(record.status)) {
      found.push({ ...base, kind: "absent", detail: "Absent" });
      continue;
    }
    if (isLateStatus(record.status) || record.lateMinutes > 0) {
      found.push({ ...base, kind: "late", detail: formatLateDuration(record.lateMinutes) });
      continue;
    }
    // An open punch on the newest recorded day is not an exception: the
    // employee may simply still be working.
    if (record.clockIn && !record.clockOut && record.date < latestDate) {
      found.push({ ...base, kind: "missingCheckout", detail: formatClock(record.clockIn) });
    }
  }

  const severity = { absent: 0, late: 1, missingCheckout: 2, early: 3 } as const;
  return found
    .sort((a, b) => b.date.localeCompare(a.date) || severity[a.kind] - severity[b.kind])
    .slice(0, 6);
}

function latestMonthKey(records: AttendanceRecord[]): string {
  let best = "";
  for (const record of records) {
    const key = record.date.slice(0, 7);
    if (key > best) best = key;
  }
  return best;
}

function previousMonthKey(key: string): string {
  if (!key || key.length < 7) return "";
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7));
  if (!Number.isFinite(year) || !Number.isFinite(month)) return "";
  const date = new Date(year, month - 2, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Month over month, limited to the same number of elapsed days so the current
 * month is not penalised for being partial.
 */
function buildMonthly(records: AttendanceRecord[], locale: string): MonthlyComparison {
  const currentKey = latestMonthKey(records);
  const previousKey = previousMonthKey(currentKey);

  const currentRows = records.filter((record) => record.date.startsWith(currentKey));
  const previousRows = records.filter((record) => record.date.startsWith(previousKey));

  const currentDays = new Set(currentRows.map((record) => record.date)).size;
  const previousDays = new Set(previousRows.map((record) => record.date)).size;
  const window = Math.max(currentDays, 0);

  const countInWindow = (rows: AttendanceRecord[]) => {
    const dates = Array.from(new Set(rows.map((record) => record.date))).sort().slice(0, window);
    const allowed = new Set(dates);
    return rows.filter((record) => allowed.has(record.date));
  };

  const currentScoped = countInWindow(currentRows);
  const previousScoped = countInWindow(previousRows);
  const rate = (rows: AttendanceRecord[]) =>
    rateOf(
      rows.filter((record) => isPresentStatus(record.status) || isLateStatus(record.status)).length,
      rows.length,
    );

  const currentRate = rate(currentScoped);
  const previousRate = rate(previousScoped);

  return {
    currentLabel: currentKey ? monthLabel(`${currentKey}-01`, locale) : "—",
    previousLabel: previousKey ? monthLabel(`${previousKey}-01`, locale) : "—",
    currentRate,
    previousRate,
    delta: Math.round((currentRate - previousRate) * 10) / 10,
    currentPresent: currentScoped.filter((record) => isPresentStatus(record.status)).length,
    currentLate: currentScoped.filter((record) => isLateStatus(record.status)).length,
    currentAbsent: currentScoped.filter((record) => isAbsentStatus(record.status)).length,
    currentDays,
    previousDays,
  };
}

/**
 * Turns the raw API rows into everything the dashboard renders. Pure, so the
 * aggregation can be tested without React or the network.
 */
export function buildAnalytics(
  rows: RawAttendanceRow[],
  filters: AnalyticsFilters,
  locale: string,
): AnalyticsPayload {
  const needle = filters.search?.trim().toLowerCase() ?? "";
  const allRecords = toRecords(rows).filter(
    (record) =>
      !needle ||
      record.employeeName.toLowerCase().includes(needle) ||
      record.employeeCode.toLowerCase().includes(needle),
  );
  const records = allRecords.filter((record) => {
    if (filters.division && record.division !== filters.division) return false;
    if (filters.department && record.department !== filters.department) return false;
    if (filters.device && !record.devices.includes(filters.device)) return false;
    return true;
  });
  const dates = distinctDates(records);

  return {
    kpis: buildKpis(records, dates[0] ?? ""),
    overallRate: rateOf(
      records.filter((record) => isPresentStatus(record.status) || isLateStatus(record.status)).length,
      records.length,
    ),
    trend: buildTrend(records, dates, locale),
    distribution: buildDistribution(records),
    departments: buildDepartments(records),
    exceptions: buildExceptions(records, dates),
    monthly: buildMonthly(records, locale),
    records,
    failed: false,
  };
}

/** The shape rendered when the request fails, so the UI never shows fake zeros. */
export function emptyAnalytics(): AnalyticsPayload {
  return {
    kpis: { totalEmployees: 0, presentToday: 0, lateArrivals: 0, absentEmployees: 0 },
    overallRate: 0,
    trend: [],
    distribution: [],
    departments: [],
    exceptions: [],
    monthly: {
      currentLabel: "—",
      previousLabel: "—",
      currentRate: 0,
      previousRate: 0,
      delta: 0,
      currentPresent: 0,
      currentLate: 0,
      currentAbsent: 0,
      currentDays: 0,
      previousDays: 0,
    },
    records: [],
    failed: true,
  };
}
