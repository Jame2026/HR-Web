/**
 * Web/mobile clock-in rules, moved from the browser so the server decides time, lateness and early leave.
 * Ported unchanged (owner decision 2026-10-30: keep the web rule) from:
 * - client/src/features/time-attendance/attendance/utils/scheduleDisplayUtils.ts
 *   (resolveEmployeeDailySchedule, buildResolvedShift, parseShiftCodeToSchedule, enrichAttendanceRecordWithDynamicSchedule)
 * - client/src/features/self-service/self-service/hooks/useClockInOutActions.ts, useCheckInScheduleAndData.ts,
 *   checkin/useEmployeeBranchGeofence.ts
 * - client/src/lib/workSchedule.ts (settingsFromRows, getScheduleForDate, computeHoursWorked)
 * Biometric scans still use calculatePunch in attendance.service.ts; the two rules differ (default start,
 * grace subtraction) and are not yet aligned.
 * Everything here is pure: callers load the rows.
 */

export interface WorkScheduleSettings {
  workingDays: number[]; workStartTime: string; workEndTime: string; saturdayStartTime: string; saturdayEndTime: string;
  breakStartTime: string; breakEndTime: string; lateGraceMinutes: number; earlyLeaveGraceMinutes: number; timezone: string;
}
export const DEFAULT_TIMEZONE = 'Asia/Phnom_Penh';
export const WORK_SCHEDULE_KEYS = [
  'working_days', 'work_start_time', 'work_end_time', 'saturday_start_time', 'saturday_end_time', 'break_start_time',
  'break_end_time', 'late_grace_minutes', 'early_leave_grace_minutes', 'timezone',
];

/** HH:MM or HH:MM:SS → minutes of day. */
export const toMin = (value: string) => { const [h, m] = value.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
/** Prisma TIME (Date at 1970-01-01 UTC) or string → "HH:MM", or null. */
export function hhmm(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(11, 16);
  return value.includes('T') ? value.split('T')[1].slice(0, 5) : value.slice(0, 5);
}

export function settingsFromRows(rows: { key: string; value: string | null }[]): WorkScheduleSettings {
  const values = Object.fromEntries(rows.map((row) => [row.key, row.value ?? undefined])) as Record<string, string | undefined>;
  let workingDays = [1, 2, 3, 4, 5, 6];
  try {
    const parsed = JSON.parse(values.working_days || '[]');
    if (Array.isArray(parsed)) { const days = parsed.map(Number).filter((d) => d >= 0 && d <= 6); if (days.length) workingDays = days; }
  } catch { /* defaults */ }
  return {
    workingDays,
    workStartTime: values.work_start_time || '08:00', workEndTime: values.work_end_time || '17:00',
    saturdayStartTime: values.saturday_start_time || '08:00', saturdayEndTime: values.saturday_end_time || '12:00',
    breakStartTime: values.break_start_time || '12:00', breakEndTime: values.break_end_time || '13:00',
    lateGraceMinutes: Number(values.late_grace_minutes ?? 15), earlyLeaveGraceMinutes: Number(values.early_leave_grace_minutes ?? 15),
    timezone: values.timezone || DEFAULT_TIMEZONE,
  };
}

/** Wall-clock parts of an instant in a time zone. */
export function zonedParts(date: Date, timeZone: string) {
  const p: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat('en-CA', { timeZone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(date)) {
    p[part.type] = part.value;
  }
  const hh = Number(p.hour === '24' ? '0' : p.hour);
  const mm = Number(p.minute);
  const ss = Number(p.second);
  return { ymd: `${p.year}-${p.month}-${p.day}`, hh, mm, ss, minutesOfDay: hh * 60 + mm, time: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` };
}
/** Day of week (0 = Sunday) of a YYYY-MM-DD date. */
export const dayOfWeek = (ymd: string) => new Date(`${ymd.slice(0, 10)}T12:00:00Z`).getUTCDay();

/** The system working-day schedule for a date, or null when the date is not a working day. */
export function scheduleForDate(settings: WorkScheduleSettings, ymd: string) {
  const dow = dayOfWeek(ymd);
  if (!settings.workingDays.includes(dow)) return null;
  const saturday = dow === 6;
  return { startTime: saturday ? settings.saturdayStartTime : settings.workStartTime, endTime: saturday ? settings.saturdayEndTime : settings.workEndTime };
}

/** The employee's site (default work location) or branch, as the check-in screen uses it. */
export interface SiteSchedule {
  name: string; latitude: number | null; longitude: number | null; geofence_radius_m: number;
  work_start_time: string; work_end_time: string; break_start_time: string; break_end_time: string;
  late_grace_minutes: number; early_leave_grace_minutes: number; is_four_punch_enabled: boolean;
}
type PlaceRow = {
  name?: string | null; latitude?: unknown; longitude?: unknown; geofence_radius_m?: number | null;
  work_start_time?: Date | string | null; work_end_time?: Date | string | null; break_start_time?: Date | string | null; break_end_time?: Date | string | null;
  late_grace_minutes?: number | null; early_leave_grace_minutes?: number | null; is_four_punch_enabled?: boolean | null;
};
const num = (v: unknown) => (v == null ? null : Number(v));
export function siteSchedule(branch: PlaceRow | null, site: PlaceRow | null): SiteSchedule | null {
  if (site) {
    return {
      name: `${site.name} (${branch?.name || 'Site'})`,
      latitude: num(site.latitude) ?? num(branch?.latitude), longitude: num(site.longitude) ?? num(branch?.longitude),
      geofence_radius_m: site.geofence_radius_m || 100,
      work_start_time: hhmm(site.work_start_time) || '07:30', work_end_time: hhmm(site.work_end_time) || '17:00',
      break_start_time: hhmm(site.break_start_time) || '11:30', break_end_time: hhmm(site.break_end_time) || '13:00',
      late_grace_minutes: site.late_grace_minutes ?? branch?.late_grace_minutes ?? 15,
      early_leave_grace_minutes: site.early_leave_grace_minutes ?? branch?.early_leave_grace_minutes ?? 15,
      is_four_punch_enabled: site.is_four_punch_enabled ?? false,
    };
  }
  if (!branch) return null;
  return {
    name: branch.name || 'Main Branch', latitude: num(branch.latitude), longitude: num(branch.longitude),
    geofence_radius_m: branch.geofence_radius_m || 100,
    work_start_time: hhmm(branch.work_start_time) || '08:00', work_end_time: hhmm(branch.work_end_time) || '17:00',
    break_start_time: hhmm(branch.break_start_time) || '12:00', break_end_time: hhmm(branch.break_end_time) || '13:00',
    late_grace_minutes: branch.late_grace_minutes ?? 15, early_leave_grace_minutes: branch.early_leave_grace_minutes ?? 15,
    is_four_punch_enabled: branch.is_four_punch_enabled ?? false,
  };
}

export function time12To24(timeStr?: string | null): string | null {
  if (!timeStr) return null;
  const trimmed = timeStr.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return /^\d{2}:\d{2}$/.test(trimmed) ? trimmed : null;
  let h = parseInt(match[1], 10);
  const ampm = match[3]?.toUpperCase();
  if (ampm === 'PM' && h < 12) h += 12;
  if (ampm === 'AM' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${match[2]}`;
}

function formatWindowTime(t?: string | null): string {
  if (!t) return '';
  const trimmed = t.trim();
  if (/am|pm/i.test(trimmed)) return trimmed;
  const parts = trimmed.split(':');
  if (parts.length >= 2) {
    const h = parseInt(parts[0], 10);
    if (!isNaN(h)) return `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, '0')}:${parts[1].slice(0, 2)} ${h >= 12 ? 'PM' : 'AM'}`;
  }
  return trimmed;
}

export interface ShiftRow {
  id: string; name?: string | null; code?: string | null; notes?: unknown; time_table?: unknown;
  late_grace_minutes?: number | null; early_leave_grace_minutes?: number | null;
}
type Extra = { code?: string; time_table?: unknown[]; late_grace_minutes?: number; early_leave_grace_minutes?: number; late_count_mode?: string };
function shiftExtra(shift: ShiftRow): Extra {
  if (!shift.notes) return {};
  try { return (typeof shift.notes === 'object' ? shift.notes : JSON.parse(String(shift.notes))) as Extra; } catch { return {}; }
}

interface Resolved {
  startTime: string; endTime: string; isOff: boolean;
  lateGraceMinutes?: number; earlyLeaveGraceMinutes?: number; lateCountMode?: string;
}
function fromShift(shift: ShiftRow): Resolved {
  const extra = shiftExtra(shift);
  const own = Array.isArray(shift.time_table) && shift.time_table.length ? shift.time_table : null;
  const rawWindows = (own || (Array.isArray(extra.time_table) && extra.time_table.length ? extra.time_table : null)) as Array<{ time_in?: string; time_out?: string }> | null;
  let windows: Array<{ time_in: string; time_out: string }>;
  // (The browser also tried shift.time_display, a column the shifts table does not have.)
  if (rawWindows?.length) windows = rawWindows.map((w) => ({ time_in: formatWindowTime(w.time_in), time_out: formatWindowTime(w.time_out) }));
  else windows = [{ time_in: '08:00 AM', time_out: '05:00 PM' }];
  return {
    startTime: time12To24(windows[0]?.time_in) || '08:00', endTime: time12To24(windows[windows.length - 1]?.time_out) || '17:00', isOff: false,
    lateGraceMinutes: shift.late_grace_minutes ?? extra.late_grace_minutes ?? 15,
    earlyLeaveGraceMinutes: shift.early_leave_grace_minutes ?? extra.early_leave_grace_minutes ?? 0,
    lateCountMode: extra.late_count_mode ?? 'from_start',
  };
}
function fromCode(code: string): Resolved | null {
  const upper = code.trim().toUpperCase();
  if (!/^\d{4}$/.test(upper)) return null;
  const sH = parseInt(upper.slice(0, 2), 10);
  let eH = parseInt(upper.slice(2, 4), 10);
  if (eH <= 12 && eH < sH) eH += 12;
  // Same 12-hour round trip as the browser (so "1224" ends at 12:00, not 24:00).
  const as12 = (h: number) => `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, '0')}:00 ${h >= 12 ? 'PM' : 'AM'}`;
  return { startTime: time12To24(as12(sH)) || '08:00', endTime: time12To24(as12(eH)) || '17:00', isOff: false, lateGraceMinutes: 15, earlyLeaveGraceMinutes: 0, lateCountMode: 'from_start' };
}

export interface TemplateRow { status?: string; assigned_employee_ids?: string[]; days?: Record<string, string | undefined> }
const OFF: Resolved = { startTime: '', endTime: '', isOff: true, lateGraceMinutes: 0, earlyLeaveGraceMinutes: 0 };
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** resolveEmployeeDailySchedule: one-off shift → template → branch hours (weekdays) → defaults. */
export function resolveDailySchedule(input: {
  employeeId: string; date: string; site: SiteSchedule | null;
  assignedShift?: { start_time: string; end_time: string; late_grace_minutes?: number | null; early_leave_grace_minutes?: number | null } | null;
  shifts: ShiftRow[]; templates: TemplateRow[];
}): Resolved {
  const { assignedShift, site } = input;
  if (assignedShift?.start_time && assignedShift?.end_time) {
    return {
      startTime: time12To24(assignedShift.start_time) || assignedShift.start_time.slice(0, 5),
      endTime: time12To24(assignedShift.end_time) || assignedShift.end_time.slice(0, 5), isOff: false,
      lateGraceMinutes: assignedShift.late_grace_minutes ?? 15, earlyLeaveGraceMinutes: assignedShift.early_leave_grace_minutes ?? 15,
    };
  }
  const template = input.templates.find((t) => t.status !== 'Disabled' && t.assigned_employee_ids?.includes(input.employeeId));
  const dow = dayOfWeek(input.date);
  const val = template?.days?.[DAY_KEYS[dow]]?.trim();
  if (template?.days && val) {
    if (val.toUpperCase() === 'OFF') return OFF;
    const lower = val.toLowerCase();
    const shift = input.shifts.find((s) => s.id === val || s.code?.toLowerCase() === lower || s.name?.toLowerCase() === lower || shiftExtra(s).code?.toLowerCase() === lower);
    if (shift) return fromShift(shift);
    return fromCode(val) ?? { startTime: '08:00', endTime: '17:00', isOff: false, lateGraceMinutes: 15, earlyLeaveGraceMinutes: 0, lateCountMode: 'from_start' };
  }
  if (dow === 0) return OFF;
  if (dow === 6) return { startTime: '08:00', endTime: '12:00', isOff: false, lateGraceMinutes: site?.late_grace_minutes ?? 15, earlyLeaveGraceMinutes: site?.early_leave_grace_minutes ?? 0 };
  if (site?.work_start_time && site?.work_end_time) {
    return { startTime: site.work_start_time, endTime: site.work_end_time, isOff: false, lateGraceMinutes: site.late_grace_minutes ?? 15, earlyLeaveGraceMinutes: site.early_leave_grace_minutes ?? 0 };
  }
  return { startTime: '08:00', endTime: '17:00', isOff: false, lateGraceMinutes: 15, earlyLeaveGraceMinutes: 0 };
}

export interface DayContext {
  employeeId: string; date: string; settings: WorkScheduleSettings; site: SiteSchedule | null;
  assignedShift: { start_time: string; end_time: string } | null; shifts: ShiftRow[]; templates: TemplateRow[];
}

/** Start/end/break/grace the check-in screen uses for today (useCheckInScheduleAndData). */
export function dayTimes(ctx: DayContext) {
  const saturday = dayOfWeek(ctx.date) === 6;
  const daySchedule = scheduleForDate(ctx.settings, ctx.date);
  const dynamic = resolveDailySchedule({ ...ctx });
  const startTime = dynamic.startTime || ctx.assignedShift?.start_time || (!saturday && ctx.site?.work_start_time) || daySchedule?.startTime || ctx.settings.workStartTime || '08:00';
  const endTime = dynamic.endTime || ctx.assignedShift?.end_time || (!saturday && ctx.site?.work_end_time) || daySchedule?.endTime || (saturday ? '12:00' : '17:00');
  return {
    workingDay: Boolean(daySchedule),
    startTime, endTime,
    breakStart: ctx.site?.break_start_time || ctx.settings.breakStartTime,
    breakEnd: ctx.site?.break_end_time || ctx.settings.breakEndTime,
    lateGrace: ctx.site?.late_grace_minutes ?? ctx.settings.lateGraceMinutes ?? 15,
    earlyGrace: ctx.site?.early_leave_grace_minutes ?? ctx.settings.earlyLeaveGraceMinutes ?? 15,
  };
}

/**
 * Status and late minutes stored for a clock-in at `clockInMin`. The browser first recorded handleClockIn's
 * result, then its auto-correct (enrichAttendanceRecordWithDynamicSchedule, which ignores one-off shifts)
 * rewrote status and late_minutes on the next load; the stored value is the corrected one when it applies.
 */
export function clockInLateness(ctx: DayContext, clockInMin: number) {
  const times = dayTimes(ctx);
  const raw = Math.max(0, clockInMin - toMin(times.startTime));
  const late = raw > times.lateGrace;
  let status = late ? 'late' : 'ontime';
  let lateMinutes = late ? raw : 0;

  const sched = resolveDailySchedule({ ...ctx, assignedShift: null });
  if (!sched.isOff && sched.startTime) {
    const rawLate = Math.max(0, clockInMin - toMin(sched.startTime));
    const grace = sched.lateGraceMinutes ?? ctx.site?.late_grace_minutes ?? 15;
    const isLate = rawLate > grace;
    lateMinutes = isLate ? (sched.lateCountMode === 'after_grace' ? Math.max(0, rawLate - grace) : rawLate) : 0;
    if (status === 'late' && !isLate) status = 'ontime';
    else if (status === 'ontime' && isLate) status = 'late';
  }
  return { status, lateMinutes, rawLateMinutes: raw };
}

/** Paid hours between clock-in and clock-out minutes of the same day, minus the break when the span covers it. */
export function hoursWorked(clockInSec: number, clockOutSec: number, breakStart: string, breakEnd: string) {
  const span = clockOutSec - clockInSec;
  if (span <= 0) return 0;
  const bs = toMin(breakStart) * 60;
  const be = toMin(breakEnd) * 60;
  const brk = be > bs && clockInSec < bs && clockOutSec > be ? be - bs : 0;
  return parseFloat(((span - brk) / 3600).toFixed(2));
}

/** Early-leave minutes stored at clock-out (raw, as the browser stored them) and whether a reason is required. */
export function clockOutEarly(ctx: DayContext, clockOutMin: number) {
  const times = dayTimes(ctx);
  const raw = Math.max(0, toMin(times.endTime) - clockOutMin);
  return { earlyMinutes: raw, needsReason: raw > times.earlyGrace, times };
}
