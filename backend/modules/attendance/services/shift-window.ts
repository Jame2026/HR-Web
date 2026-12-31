import {
  resolveDailySchedule,
  toMin,
  type DayContext,
  type ScheduleSource,
} from './web-attendance-rules.js';

export const LATE_GRACE_MINUTES = 15;

const MINUTES_PER_DAY = 24 * 60;

export interface ShiftWindow {
  date: string;
  timezone: string;
  hasShift: boolean;
  isOff: boolean;
  source: ScheduleSource;
  startTime: string;
  endTime: string;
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
 * Why the employee may not check in today, or null when they may. Only an assigned shift counts:
 * branch or location working hours are not the employee's own shift.
 */
export function checkInBlockReason(window: Pick<ShiftWindow, 'hasShift' | 'isOff' | 'source'>): string | null {
  if (window.isOff) return 'Today is your day off. Use Overtime or a Time Request for extra work.';
  if (!window.hasShift || window.source === 'site') return 'No shift is assigned to you today. Please contact HR.';
  return null;
}

export function shiftWindowFor(ctx: DayContext): ShiftWindow {
  const resolved = resolveDailySchedule(ctx);

  const base = {
    date: ctx.date,
    timezone: ctx.settings.timezone,
    source: resolved.source,
    isOff: resolved.isOff,
    graceMinutes: resolved.lateGraceMinutes ?? ctx.site?.late_grace_minutes ?? ctx.settings.lateGraceMinutes ?? LATE_GRACE_MINUTES,
  };

  const startMin = toMinutes(resolved.startTime);
  const rawEndMin = toMinutes(resolved.endTime);

  const substitutedSiteHours = resolved.source === 'site' && ctx.site?.hours_configured === false;
  const hasShift = !resolved.isOff && resolved.source !== 'default' && !substitutedSiteHours && startMin !== null && rawEndMin !== null;

  if (!hasShift) {
    return { ...base, hasShift: false, startTime: '', endTime: '', startMin: 0, endMin: 0, overnight: false };
  }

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

function elapsedSinceStart(window: ShiftWindow, minutesOfDay: number): number {
  const now = window.overnight && minutesOfDay < window.startMin
    ? minutesOfDay + MINUTES_PER_DAY
    : minutesOfDay;
  return now - window.startMin;
}

export interface LateCheckIn {
  required: boolean;
  isLate: boolean;
  lateMinutes: number;
  graceMinutes: number;
  shiftStart: string;
  reason: 'LATE_REASON_REQUIRED' | null;
}

export function lateCheckIn(window: ShiftWindow, minutesOfDay: number): LateCheckIn {
  if (!window.hasShift) {
    return { required: false, isLate: false, lateMinutes: 0, graceMinutes: window.graceMinutes, shiftStart: '', reason: null };
  }
  const raw = Math.max(0, elapsedSinceStart(window, minutesOfDay));
  const required = raw > window.graceMinutes && window.graceMinutes >= 0;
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
  required: boolean;
  isEarly: boolean;
  earlyMinutes: number;
  shiftEnd: string;
  reason: 'EARLY_CHECKOUT_REASON_REQUIRED' | null;
}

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

export function clockLabel(value: string): string {
  const minutes = toMinutes(value);
  if (minutes === null) return value;
  const hour24 = Math.floor(minutes / 60) % 24;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minutes % 60).padStart(2, '0')} ${suffix}`;
}

/** "You are late for your 8:00 AM shift. Please enter a reason." */
export function lateReasonMessage(info: LateCheckIn): string {
  return `You are ${info.lateMinutes} minute${info.lateMinutes === 1 ? '' : 's'} late for your ${clockLabel(info.shiftStart)} shift. Please enter a reason.`;
}

/** "You are early for your 5:00 PM shift end. Please enter a reason." */
export function earlyReasonMessage(info: EarlyCheckOut): string {
  return `You are ${info.earlyMinutes} minute${info.earlyMinutes === 1 ? '' : 's'} early for your ${clockLabel(info.shiftEnd)} shift end. Please enter a reason.`;
}
