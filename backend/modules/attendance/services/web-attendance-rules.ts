import { hhmm } from "./web-attendance-site.js";
import type { SiteSchedule } from "./web-attendance-site.js";
export { hhmm, siteSchedule } from "./web-attendance-site.js";
export type { SiteSchedule } from "./web-attendance-site.js";

export interface WorkScheduleSettings {
  workingDays: number[]; workStartTime: string; workEndTime: string; saturdayStartTime: string; saturdayEndTime: string;
  breakStartTime: string; breakEndTime: string; lateGraceMinutes: number; earlyLeaveGraceMinutes: number; timezone: string;
}
export const DEFAULT_TIMEZONE = 'Asia/Phnom_Penh';
export const WORK_SCHEDULE_KEYS = [
  'working_days', 'work_start_time', 'work_end_time', 'saturday_start_time', 'saturday_end_time', 'break_start_time',
  'break_end_time', 'late_grace_minutes', 'early_leave_grace_minutes', 'timezone',
];

export const toMin = (value: string) => { const [h, m] = value.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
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
export const dayOfWeek = (ymd: string) => new Date(`${ymd.slice(0, 10)}T12:00:00Z`).getUTCDay();
export function scheduleForDate(settings: WorkScheduleSettings, ymd: string) {
  const dow = dayOfWeek(ymd);
  if (!settings.workingDays.includes(dow)) return null;
  const saturday = dow === 6;
  return { startTime: saturday ? settings.saturdayStartTime : settings.workStartTime, endTime: saturday ? settings.saturdayEndTime : settings.workEndTime };
}

export function time12To24(timeStr?: string | null): string | null {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const trimmed = timeStr.trim();
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i.exec(trimmed);
  if (!match) return /^\d{2}:\d{2}$/.test(trimmed) ? trimmed : null;
  let h = Number.parseInt(match[1], 10);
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
    const h = Number.parseInt(parts[0], 10);
    if (!Number.isNaN(h)) return `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, '0')}:${parts[1].slice(0, 2)} ${h >= 12 ? 'PM' : 'AM'}`;
  }
  return trimmed;
}

type ShiftTimeValue = Date | string | null;
export interface ShiftRow {
  id: string; name?: string | null; code?: string | null; notes?: unknown; time_table?: unknown;
  late_grace_minutes?: number | null; early_leave_grace_minutes?: number | null;
  start_time?: ShiftTimeValue; end_time?: ShiftTimeValue;
  break_start?: ShiftTimeValue; break_end?: ShiftTimeValue;
}
type Extra = { code?: string; time_table?: unknown[]; late_grace_minutes?: number; early_leave_grace_minutes?: number; late_count_mode?: string };
export function shiftExtra(shift: ShiftRow): Extra {
  if (!shift.notes) return {};
  if (typeof shift.notes === 'object') return shift.notes as Extra;
  if (typeof shift.notes !== 'string') return {};
  try { return (JSON.parse(shift.notes) as Extra | null) ?? {}; } catch { return {}; }
}

export type ScheduleSource = 'assignment' | 'template' | 'site' | 'default';

export interface Resolved {
  startTime: string; endTime: string; isOff: boolean;
  lateGraceMinutes?: number; earlyLeaveGraceMinutes?: number; lateCountMode?: string;
  breakStart?: string; breakEnd?: string;
  source: ScheduleSource;
}
type RawWindow = { time_in?: string; time_out?: string };
type BreakSource = Pick<ShiftRow, 'break_start' | 'break_end' | 'time_table' | 'notes'>;

function shiftWindows(shift: BreakSource): RawWindow[] | null {
  const extra = shiftExtra({ id: '', notes: shift.notes });
  const own = Array.isArray(shift.time_table) && shift.time_table.length ? shift.time_table : null;
  return (own || (Array.isArray(extra.time_table) && extra.time_table.length ? extra.time_table : null)) as RawWindow[] | null;
}

/** The shift's saved break, or else the unpaid gap between its first two windows. */
function shiftBreak(shift: BreakSource) {
  const windows = shiftWindows(shift);
  const split = windows && windows.length > 1 ? windows : null;
  return {
    breakStart: hhmm(shift.break_start) || (split ? time12To24(formatWindowTime(split[0].time_out)) || undefined : undefined),
    breakEnd: hhmm(shift.break_end) || (split ? time12To24(formatWindowTime(split[1].time_in)) || undefined : undefined),
  };
}

export function scheduleFromShift(shift: ShiftRow, source: ScheduleSource = 'template'): Resolved {
  const extra = shiftExtra(shift);
  const rawWindows = shiftWindows(shift);
  let windows: Array<{ time_in: string; time_out: string }>;
  if (rawWindows?.length) windows = rawWindows.map((w) => ({ time_in: formatWindowTime(w.time_in), time_out: formatWindowTime(w.time_out) }));
  else windows = [{ time_in: hhmm(shift.start_time) || '08:00', time_out: hhmm(shift.end_time) || '17:00' }];
  return {
    startTime: time12To24(windows[0]?.time_in) || '08:00', endTime: time12To24(windows.at(-1)?.time_out) || '17:00', isOff: false,
    lateGraceMinutes: shift.late_grace_minutes ?? extra.late_grace_minutes ?? 15,
    earlyLeaveGraceMinutes: shift.early_leave_grace_minutes ?? extra.early_leave_grace_minutes ?? 0,
    ...shiftBreak(shift),
    lateCountMode: extra.late_count_mode ?? 'from_start',
    source,
  };
}
function fromCode(code: string): Resolved | null {
  const upper = code.trim().toUpperCase();
  if (!/^\d{4}$/.test(upper)) return null;
  const sH = Number.parseInt(upper.slice(0, 2), 10);
  let eH = Number.parseInt(upper.slice(2, 4), 10);
  if (eH <= 12 && eH < sH) eH += 12;
  const as12 = (h: number) => `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, '0')}:00 ${h >= 12 ? 'PM' : 'AM'}`;
  return { startTime: time12To24(as12(sH)) || '08:00', endTime: time12To24(as12(eH)) || '17:00', isOff: false, lateGraceMinutes: 15, earlyLeaveGraceMinutes: 0, lateCountMode: 'from_start', source: 'template' };
}

export interface TemplatePeriod { employee_id: string; effective_from: string; effective_to?: string | null }
export interface TemplateRow { status?: string; assigned_employee_ids?: string[]; assignment_periods?: TemplatePeriod[]; days?: Record<string, string | undefined> }

export function templatesForDate(templates: TemplateRow[], employeeId: string, date: string): TemplateRow[] {
  const active = templates.filter((template) => template.status !== 'Disabled');
  const ownPeriods = (template: TemplateRow) => (template.assignment_periods ?? []).filter((period) => period.employee_id === employeeId && period.effective_from);
  const [current] = active
    .flatMap((template) => ownPeriods(template).map((period) => ({ template, from: period.effective_from.slice(0, 10), to: period.effective_to?.slice(0, 10) })))
    .filter(({ from, to }) => from <= date && (!to || date <= to))
    .sort((a, b) => b.from.localeCompare(a.from));
  if (current) return [{ ...current.template, assigned_employee_ids: [employeeId] }];
  return active.filter((template) => template.assigned_employee_ids?.includes(employeeId) && !ownPeriods(template).length);
}
export interface AssignedShift {
  start_time: string; end_time: string; late_grace_minutes?: number | null; early_leave_grace_minutes?: number | null;
  break_start?: ShiftTimeValue; break_end?: ShiftTimeValue; time_table?: unknown; notes?: unknown;
}
const OFF: Resolved = { startTime: '', endTime: '', isOff: true, lateGraceMinutes: 0, earlyLeaveGraceMinutes: 0, source: 'default' };
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function resolveDailySchedule(input: {
  override?: Resolved;
  employeeId: string; date: string; site: SiteSchedule | null;
  assignedShift?: AssignedShift | null;
  shifts: ShiftRow[]; templates: TemplateRow[];
}): Resolved {
  if (input.override) return input.override;
  return resolveRegularSchedule(input);
}

/** What one cell of a weekly template means: a rest day, a named shift or an hour code. */
export function templateDay(val: string, shifts: ShiftRow[]): { resolved: Resolved; shift?: ShiftRow } {
  if (val.toUpperCase() === 'OFF') return { resolved: { ...OFF, source: 'template' } };
  const lower = val.toLowerCase();
  const shift = shifts.find((s) => s.id === val || s.code?.toLowerCase() === lower || s.name?.toLowerCase() === lower || shiftExtra(s).code?.toLowerCase() === lower);
  if (shift) return { resolved: scheduleFromShift(shift, 'template'), shift };
  return { resolved: fromCode(val) ?? { ...OFF, source: 'template' } };
}

function resolveRegularSchedule(input: Parameters<typeof resolveDailySchedule>[0]): Resolved {
  const { assignedShift, site } = input;

  if (assignedShift?.start_time && assignedShift?.end_time) {
    return {
      startTime: time12To24(assignedShift.start_time) || assignedShift.start_time.slice(0, 5),
      endTime: time12To24(assignedShift.end_time) || assignedShift.end_time.slice(0, 5), isOff: false,
      lateGraceMinutes: assignedShift.late_grace_minutes ?? 15, earlyLeaveGraceMinutes: assignedShift.early_leave_grace_minutes ?? 15,
      ...shiftBreak(assignedShift),
      source: 'assignment',
    };
  }

  const template = input.templates.find((t) => t.status !== 'Disabled' && t.assigned_employee_ids?.includes(input.employeeId));
  const dow = dayOfWeek(input.date);
  const rawDay = template?.days?.[DAY_KEYS[dow]];
  const val = typeof rawDay === 'string' ? rawDay.trim() : '';
  if (template?.days && val) return templateDay(val, input.shifts).resolved;

  if (dow === 0) return OFF;
  if (dow === 6) {
    return { startTime: '08:00', endTime: '12:00', isOff: false, lateGraceMinutes: site?.late_grace_minutes ?? 15, earlyLeaveGraceMinutes: site?.early_leave_grace_minutes ?? 0, source: 'site' };
  }
  if (site?.work_start_time && site?.work_end_time) {
    return { startTime: site.work_start_time, endTime: site.work_end_time, isOff: false, lateGraceMinutes: site.late_grace_minutes ?? 15, earlyLeaveGraceMinutes: site.early_leave_grace_minutes ?? 0, source: 'site' };
  }

  return { startTime: '08:00', endTime: '17:00', isOff: false, lateGraceMinutes: 15, earlyLeaveGraceMinutes: 0, source: 'default' };
}

export interface DayContext {
  override?: Resolved;
  employeeId: string; date: string; settings: WorkScheduleSettings; site: SiteSchedule | null;
  assignedShift: AssignedShift | null; shifts: ShiftRow[]; templates: TemplateRow[];
}

export function dayTimes(ctx: DayContext) {
  const saturday = dayOfWeek(ctx.date) === 6;
  const daySchedule = scheduleForDate(ctx.settings, ctx.date);
  const dynamic = resolveDailySchedule({ ...ctx });
  const startTime = dynamic.startTime || ctx.assignedShift?.start_time || (!saturday && ctx.site?.work_start_time) || daySchedule?.startTime || ctx.settings.workStartTime || '08:00';
  const endTime = dynamic.endTime || ctx.assignedShift?.end_time || (!saturday && ctx.site?.work_end_time) || daySchedule?.endTime || (saturday ? '12:00' : '17:00');
  return {
    workingDay: ctx.override ? !ctx.override.isOff : Boolean(daySchedule),
    startTime, endTime,
    scheduleSource: dynamic.source,
    // The shift's own break wins over the site or company break.
    breakStart: ctx.override?.breakStart || dynamic.breakStart || ctx.site?.break_start_time || ctx.settings.breakStartTime,
    breakEnd: ctx.override?.breakEnd || dynamic.breakEnd || ctx.site?.break_end_time || ctx.settings.breakEndTime,
    lateGrace: ctx.override?.lateGraceMinutes ?? ctx.site?.late_grace_minutes ?? ctx.settings.lateGraceMinutes ?? 15,
    earlyGrace: ctx.override?.earlyLeaveGraceMinutes ?? ctx.site?.early_leave_grace_minutes ?? ctx.settings.earlyLeaveGraceMinutes ?? 15,
  };
}

export function clockInLateness(ctx: DayContext, clockInMin: number) {
  const times = dayTimes(ctx);
  const raw = ctx.override?.isOff ? 0 : Math.max(0, clockInMin - toMin(times.startTime));
  const late = raw > times.lateGrace;
  let status = late ? 'late' : 'ontime';
  let lateMinutes = late ? raw : 0;

  const sched = resolveDailySchedule({ ...ctx, assignedShift: null });
  if (!sched.isOff && sched.startTime) {
    const rawLate = Math.max(0, clockInMin - toMin(sched.startTime));
    const grace = sched.lateGraceMinutes ?? ctx.site?.late_grace_minutes ?? 15;
    const isLate = rawLate > grace;
    const countedLate = sched.lateCountMode === 'after_grace' ? Math.max(0, rawLate - grace) : rawLate;
    lateMinutes = isLate ? countedLate : 0;
    if (status === 'late' && !isLate) status = 'ontime';
    else if (status === 'ontime' && isLate) status = 'late';
  }
  return { status, lateMinutes, rawLateMinutes: raw };
}

export function hoursWorked(clockInSec: number, clockOutSec: number, breakStart: string, breakEnd: string) {
  const span = clockOutSec - clockInSec;
  if (span <= 0) return 0;
  let bs = toMin(breakStart) * 60;
  let be = toMin(breakEnd) * 60;
  if (be < bs) be += 86_400; // The break runs past midnight; equal times still mean no break.
  // A night shift passes a check-out beyond 24:00; its after-midnight break falls on the next day too.
  if (clockOutSec > 86_400 && bs < clockInSec) { bs += 86_400; be += 86_400; }
  const brk = be > bs && clockInSec < bs && clockOutSec > be ? be - bs : 0;
  return Number.parseFloat(((span - brk) / 3600).toFixed(2));
}

export function clockOutEarly(ctx: DayContext, clockOutMin: number) {
  const times = dayTimes(ctx);
  const raw = ctx.override?.isOff ? 0 : Math.max(0, toMin(times.endTime) - clockOutMin);
  return { earlyMinutes: raw, needsReason: raw > times.earlyGrace, times };
}
