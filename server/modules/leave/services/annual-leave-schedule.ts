import { prisma } from '../../../config/database.js';
import { ValidationError } from '../../../utils/http-error.js';
import { loadDay } from '../../attendance/services/self-attendance.service.js';
import { dayTimes, resolveDailySchedule, toMin } from '../../attendance/services/web-attendance-rules.js';
import { calculateAnnualLeaveForShifts, type AnnualLeavePeriod, type ScheduledLeaveShift } from './annual-leave-calculation.js';

export interface AnnualLeaveCalculationInput {
  employee_id: string;
  start_date: string;
  end_date: string;
  period: 'daily' | 'half' | 'hourly';
  start_minute?: number;
  end_minute?: number;
}

/** Resolve leave against the same assigned shifts and schedules used by check-in. */
export async function calculateScheduledAnnualLeave(input: AnnualLeaveCalculationInput) {
  const start = new Date(`${input.start_date}T00:00:00Z`);
  const end = new Date(`${input.end_date}T00:00:00Z`);
  const length = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  if (!Number.isFinite(length) || length < 1 || length > 366) throw new ValidationError('Select a valid range of up to 366 days');
  if (input.period !== 'daily' && length !== 1) throw new ValidationError('Hourly and half leave must be for one shift date');
  if (input.period === 'hourly' && (input.start_minute === undefined || input.end_minute === undefined)) throw new ValidationError('Enter the hourly leave start and end times');
  const shifts: ScheduledLeaveShift[] = [];
  for (let offset = 0; offset < length; offset++) {
    const day = new Date(start.getTime() + offset * 86400000);
    const date = day.toISOString().slice(0, 10);
    const { ctx } = await loadDay(input.employee_id, new Date(`${date}T05:00:00Z`));
    if (ctx.date !== date) throw new ValidationError('The work schedule timezone cannot resolve the selected date');
    const schedule = resolveDailySchedule(ctx);
    if (schedule.isOff || !schedule.startTime || !schedule.endTime) continue;
    const assignment = await prisma.shift_assignments.findFirst({
      where: { employee_id: input.employee_id, deleted_at: null, shifts: { shift_date: day, deleted_at: null } },
      select: { shifts: { select: { break_start: true, break_end: true } } },
    });
    const format = (value: Date | null | undefined) => value ? value.getUTCHours() * 60 + value.getUTCMinutes() : undefined;
    const times = dayTimes(ctx);
    const breakStart = format(assignment?.shifts?.break_start) ?? toMin(times.breakStart);
    const breakEnd = format(assignment?.shifts?.break_end) ?? toMin(times.breakEnd);
    shifts.push({ startMinute: toMin(schedule.startTime), endMinute: toMin(schedule.endTime), breaks: breakStart !== breakEnd ? [{ startMinute: breakStart, endMinute: breakEnd }] : [] });
  }
  if (!shifts.length) throw new ValidationError('The selected dates have no scheduled working time');
  const period: AnnualLeavePeriod = input.period === 'hourly'
    ? { kind: 'hourly', startMinute: input.start_minute!, endMinute: input.end_minute! }
    : { kind: input.period };
  try { return calculateAnnualLeaveForShifts(shifts, period); }
  catch (error) { throw new ValidationError((error as Error).message); }
}
