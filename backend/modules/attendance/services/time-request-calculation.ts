import { ValidationError } from '../../../utils/http-error.js';
import { dayOfWeek, dayTimes, resolveDailySchedule, scheduleForDate, scheduleFromShift, toMin, type DayContext, type ShiftRow } from './web-attendance-rules.js';

export interface AdjustmentSchedule {
  startTime: string;
  endTime: string;
  breakStart: string;
  breakEnd: string;
  lateGrace: number;
  earlyGrace: number;
  lateCountMode: string;
  isOff: boolean;
  overnight: boolean;
}

/**
 * Resolve the employee's date-specific schedule, preserving OFF days and configured fallbacks.
 */
export function adjustmentSchedule(ctx: DayContext, rules?: Omit<ShiftRow, 'id'> | null): AdjustmentSchedule {
  const resolved = resolveDailySchedule(ctx);
  const times = dayTimes(ctx);
  const useSystem = resolved.source === 'default' || (resolved.source === 'site' && (dayOfWeek(ctx.date) === 6 || ctx.site?.hours_configured === false));
  const system = useSystem ? scheduleForDate(ctx.settings, ctx.date) : null;
  const assigned = rules ? scheduleFromShift({ ...rules, id: '' }, 'assignment') : null;
  const startTime = useSystem ? system?.startTime || '' : resolved.startTime;
  const endTime = useSystem ? system?.endTime || '' : resolved.endTime;
  return {
    startTime, endTime,
    breakStart: assigned?.breakStart || resolved.breakStart || times.breakStart,
    breakEnd: assigned?.breakEnd || resolved.breakEnd || times.breakEnd,
    lateGrace: useSystem ? ctx.settings.lateGraceMinutes : resolved.lateGraceMinutes ?? times.lateGrace,
    earlyGrace: useSystem ? ctx.settings.earlyLeaveGraceMinutes : resolved.earlyLeaveGraceMinutes ?? times.earlyGrace,
    lateCountMode: assigned?.lateCountMode || resolved.lateCountMode || 'from_start',
    isOff: useSystem ? !system : resolved.isOff,
    overnight: Boolean(startTime && endTime && toMin(endTime) <= toMin(startTime)),
  };
}

/**
 * Recalculate merged punches using actual or scheduled breaks, overnight hours, and grace rules.
 */
export function calculateAdjustedAttendance(
  punches: { clock_in: Date | null; clock_out: Date | null; break_out?: Date | null; break_in?: Date | null },
  schedule: AdjustmentSchedule,
) {
  const start = toMin(schedule.startTime);
  /**
   * Convert stored UTC times to the overnight shift's minute timeline.
   */
  const minute = (value: Date) => {
    const raw = value.getUTCHours() * 60 + value.getUTCMinutes() + value.getUTCSeconds() / 60;
    return schedule.overnight && raw < start - 720 ? raw + 1440 : raw;
  };
  const clockIn = punches.clock_in ? minute(punches.clock_in) : null;
  let clockOut = punches.clock_out ? minute(punches.clock_out) : null;
  if (clockIn !== null && clockOut !== null && clockOut <= clockIn) {
    if (!schedule.overnight) throw new ValidationError('Clock-out must be after clock-in for this schedule');
    clockOut += 1440;
  }
  const rawLate = !schedule.isOff && clockIn !== null ? Math.max(0, Math.floor(clockIn - start)) : 0;
  const isLate = rawLate > schedule.lateGrace;
  const lateMinutes = isLate ? (schedule.lateCountMode === 'after_grace' ? Math.max(0, rawLate - schedule.lateGrace) : rawLate) : 0;
  const end = toMin(schedule.endTime) + (schedule.overnight ? 1440 : 0);
  const rawEarly = !schedule.isOff && clockOut !== null ? Math.max(0, Math.floor(end - clockOut)) : 0;
  let hours: number | null = null;
  if (clockIn !== null && clockOut !== null) {
    /**
     * Place scheduled breaks on the same overnight timeline as the punches.
     */
    const breakMinute = (value: string) => {
      const raw = toMin(value);
      return schedule.overnight && raw < start ? raw + 1440 : raw;
    };
    const breakStart = punches.break_out && punches.break_in ? minute(punches.break_out) : breakMinute(schedule.breakStart);
    let breakEnd = punches.break_out && punches.break_in ? minute(punches.break_in) : breakMinute(schedule.breakEnd);
    if (schedule.overnight && breakEnd < breakStart) breakEnd += 1440;
    const overlap = Math.max(0, Math.min(clockOut, breakEnd) - Math.max(clockIn, breakStart));
    hours = Number((Math.max(0, clockOut - clockIn - overlap) / 60).toFixed(2));
  }
  return {
    hours_worked: hours,
    status: clockIn === null ? 'absent' : isLate ? 'late' : 'ontime',
    late_minutes: lateMinutes, is_late: isLate,
    early_leave_minutes: rawEarly, early_minutes: rawEarly,
    is_early_checkout: rawEarly > schedule.earlyGrace,
  };
}
