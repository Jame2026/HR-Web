import {
  resolveDailySchedule,
  toMin,
  type DayContext,
  type ScheduleSource,
} from './web-attendance-rules.js';

/**
 * The reason rule for web/mobile attendance.
 *
 * "Late" and "early" are always measured against the employee's OWN shift for
 * that weekday — the shift their active schedule template names in
 * `days.mon…sun` (e.g. `0705`, `0906`, `0105`, or `OFF`). Nothing here hardcodes
 * 08:00 or 09:00: the window comes from `resolveDailySchedule`, which already
 * encodes the project's precedence (one-off shift assignment → active template →
 * site/branch hours → system defaults).
 *
 * Two different thresholds, on purpose:
 *  - check-in  needs a reason at `start + grace` (inclusive), so an 08:00 shift
 *              requires one from 08:15 onward;
 *  - check-out needs a reason at any minute before `end` (no grace).
 */
export const LATE_GRACE_MINUTES = 15;

/** Reasons are capped here; see `REASON_MAX_LENGTH` in the validators. */
export const REASON_MAX_LENGTH = 500;

const MINUTES_PER_DAY = 24 * 60;

export interface ShiftWindow {
  date: string;
  timezone: string;
  /** False when the employee has no shift today: an OFF day, or no template/site/default reached. */
  hasShift: boolean;
  isOff: boolean;
  /** Which rule produced the window; `default` means nothing matched and the times are a placeholder. */
  source: ScheduleSource;
  /** `HH:MM` as resolved. Empty when there is no shift. */
  startTime: string;
  endTime: string;
  /** Minutes of day. `endMin` can exceed 1440 for an overnight shift (22:00 → 06:00 gives 1320 → 1800). */
  startMin: number;
  endMin: number;
  overnight: boolean;
  graceMinutes: number;
}

function toMinutes(value: string | null | undefined): number | null {
  if (!value || !/^\d{1,2}:\d{2}/.test(value)) return null;
  const minutes = toMin(value);
  return Number.isFinite(minutes) ? minutes : null;
}

/**
 * Today's shift for this employee.
 *
 * `source: 'default'` is deliberately not treated as a shift: it is the 08:00–17:00
 * placeholder used when no assignment, template, or site hours exist, and demanding
 * a reason against a number nobody configured would be wrong.
 */
export function shiftWindowFor(ctx: DayContext): ShiftWindow {
  const resolved = resolveDailySchedule({
    employeeId: ctx.employeeId,
    date: ctx.date,
    site: ctx.site,
    assignedShift: ctx.assignedShift,
    shifts: ctx.shifts,
    templates: ctx.templates,
  });

  const base = {
    date: ctx.date,
    timezone: ctx.settings.timezone,
    source: resolved.source,
    isOff: resolved.isOff,
    graceMinutes: resolved.lateGraceMinutes ?? ctx.site?.late_grace_minutes ?? ctx.settings.lateGraceMinutes ?? LATE_GRACE_MINUTES,
  };

  const startMin = toMinutes(resolved.startTime);
  const rawEndMin = toMinutes(resolved.endTime);
  const hasShift = !resolved.isOff && resolved.source !== 'default' && startMin !== null && rawEndMin !== null;

  if (!hasShift) {
    return { ...base, hasShift: false, startTime: '', endTime: '', startMin: 0, endMin: 0, overnight: false };
  }

  // An end at or before the start means the shift crosses midnight.
  const overnight = rawEndMin <= startMin;
  const endMin = overnight ? rawEndMin + MINUTES_PER_DAY : rawEndMin;

  return {
    ...base,
    hasShift: true,
    startTime: resolved.startTime,
    endTime: resolved.endTime,
    startMin,
    endMin,
    overnight,
  };
}

/**
 * Minutes since the shift started, or null outside a shift.
 *
 * For an overnight shift, a clock time before the start belongs to the tail of
 * that shift and is pushed past midnight so the arithmetic stays monotonic.
 */
function elapsedSinceStart(window: ShiftWindow, minutesOfDay: number): number {
  const now = window.overnight && minutesOfDay < window.startMin
    ? minutesOfDay + MINUTES_PER_DAY
    : minutesOfDay;
  return now - window.startMin;
}

export interface LateCheckIn {
  /** True when the caller must supply a reason before the check-in is accepted. */
  required: boolean;
  isLate: boolean;
  /** Minutes past the shift start, counting the grace period. */
  lateMinutes: number;
  graceMinutes: number;
  shiftStart: string;
  reason: 'LATE_REASON_REQUIRED' | null;
}

/**
 * Late check-in. A reason is required from `start + grace` onward; at exactly
 * `start + grace` the record is also marked late so the row and the demand agree.
 */
export function lateCheckIn(window: ShiftWindow, minutesOfDay: number): LateCheckIn {
  if (!window.hasShift) {
    return { required: false, isLate: false, lateMinutes: 0, graceMinutes: window.graceMinutes, shiftStart: '', reason: null };
  }
  const raw = Math.max(0, elapsedSinceStart(window, minutesOfDay));
  const required = raw >= window.graceMinutes && window.graceMinutes >= 0;
  return {
    required,
    isLate: required,
    lateMinutes: required ? raw : 0,
    graceMinutes: window.graceMinutes,
    shiftStart: window.startTime,
    reason: required ? 'LATE_REASON_REQUIRED' : null,
  };
}

export interface EarlyCheckOut {
  /** True when the caller must supply a reason before the check-out is accepted. */
  required: boolean;
  isEarly: boolean;
  /** Minutes before the shift end. Zero once the shift end has passed. */
  earlyMinutes: number;
  shiftEnd: string;
  reason: 'EARLY_CHECKOUT_REASON_REQUIRED' | null;
}

/** Early checkout: any minute before the shift end, with no grace period. */
export function earlyCheckOut(window: ShiftWindow, minutesOfDay: number): EarlyCheckOut {
  if (!window.hasShift) {
    return { required: false, isEarly: false, earlyMinutes: 0, shiftEnd: '', reason: null };
  }
  const now = window.overnight && minutesOfDay < window.startMin
    ? minutesOfDay + MINUTES_PER_DAY
    : minutesOfDay;
  const early = Math.max(0, window.endMin - now);
  return {
    required: early > 0,
    isEarly: early > 0,
    earlyMinutes: early,
    shiftEnd: window.endTime,
    reason: early > 0 ? 'EARLY_CHECKOUT_REASON_REQUIRED' : null,
  };
}

/** `08:05` → `8:05 AM`, so a message reads like the shift the employee was told. */
export function clockLabel(value: string): string {
  const minutes = toMinutes(value);
  if (minutes === null) return value;
  const hour24 = Math.floor(minutes / 60) % 24;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minutes % 60).padStart(2, '0')} ${suffix}`;
}

/** "You are 16 minutes late for your 8:00 AM shift. Please enter a reason." */
export function lateReasonMessage(info: LateCheckIn): string {
  return `You are ${info.lateMinutes} minute${info.lateMinutes === 1 ? '' : 's'} late for your ${clockLabel(info.shiftStart)} shift. Please enter a reason.`;
}

/** "You are 45 minutes early for your 5:00 PM shift end. Please enter a reason." */
export function earlyReasonMessage(info: EarlyCheckOut): string {
  return `You are ${info.earlyMinutes} minute${info.earlyMinutes === 1 ? '' : 's'} early for your ${clockLabel(info.shiftEnd)} shift end. Please enter a reason.`;
}
