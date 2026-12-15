import { prisma } from '../../../config/database.js';
import { ValidationError } from '../../../utils/http-error.js';
import { loadDay } from '../../attendance/services/self-attendance.service.js';
import { dayTimes, resolveDailySchedule, time12To24, toMin, type DayContext } from '../../attendance/services/web-attendance-rules.js';
import { calculateAnnualLeaveForShifts, type AnnualLeavePeriod, type ScheduledLeaveShift } from './annual-leave-calculation.js';

export interface AnnualLeaveCalculationInput {
  employee_id: string;
  start_date: string;
  end_date: string;
  period: 'daily' | 'half' | 'hourly';
  start_minute?: number;
  end_minute?: number;
}

export function templateBreaks(ctx: DayContext): Array<{ startMinute: number; endMinute: number }> | null {
  if (ctx.assignedShift) return null;
  const template = ctx.templates.find(item => item.status !== 'Disabled' && item.assigned_employee_ids?.includes(ctx.employeeId));
  const weekday = new Date(`${ctx.date}T00:00:00Z`).getUTCDay();
  const rawDay = template?.days?.[['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][weekday]];
  const value = typeof rawDay === 'string' ? rawDay.trim() : '';
  if (!value) return null;
  const notes = (value: unknown): { code?: string; time_table?: unknown } => {
    if (value && typeof value === 'object') return value as { code?: string; time_table?: unknown };
    if (typeof value !== 'string') return {};
    try {
      const parsed: unknown = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? parsed as { code?: string; time_table?: unknown } : {};
    } catch { return {}; }
  };
  const shift = ctx.shifts.find(item => item.id === value || item.code?.toLowerCase() === value.toLowerCase() || item.name?.toLowerCase() === value.toLowerCase() || notes(item.notes).code?.toLowerCase() === value.toLowerCase());
  if (!shift) return null;
  const raw = Array.isArray(shift.time_table) && shift.time_table.length ? shift.time_table : notes(shift.notes).time_table;
  if (!Array.isArray(raw) || raw.length < 2) return null;
  const windows = raw as Array<{ time_in?: string; time_out?: string }>;
  const breaks: Array<{ startMinute: number; endMinute: number }> = [];
  for (let index = 0; index < windows.length - 1; index++) {
    const from = time12To24(windows[index].time_out);
    const to = time12To24(windows[index + 1].time_in);
    if (!from || !to) throw new ValidationError('The shift template has invalid working times');
    if (from !== to) breaks.push({ startMinute: toMin(from), endMinute: toMin(to) });
  }
  return breaks;
}

async function resolveScheduledLeaveShift(employeeId: string, day: Date): Promise<ScheduledLeaveShift | null> {
  const date = day.toISOString().slice(0, 10);
  const { ctx } = await loadDay(employeeId, new Date(`${date}T05:00:00Z`));
  if (ctx.date !== date) throw new ValidationError('The work schedule timezone cannot resolve the selected date');
  const schedule = resolveDailySchedule(ctx);
  if (schedule.isOff || !schedule.startTime || !schedule.endTime) return null;
  const assignment = await prisma.shift_assignments.findFirst({
    where: { employee_id: employeeId, deleted_at: null, shifts: { shift_date: day, deleted_at: null } },
    select: { shifts: { select: { break_start: true, break_end: true } } },
  });
  const format = (value: Date | null | undefined) => value ? value.getUTCHours() * 60 + value.getUTCMinutes() : undefined;
  const times = dayTimes(ctx);
  const breakStart = assignment ? format(assignment.shifts?.break_start) : toMin(times.breakStart);
  const breakEnd = assignment ? format(assignment.shifts?.break_end) : toMin(times.breakEnd);
  const breaks = templateBreaks(ctx) ?? (breakStart !== undefined && breakEnd !== undefined && breakStart !== breakEnd ? [{ startMinute: breakStart, endMinute: breakEnd }] : []);
  return { startMinute: toMin(schedule.startTime), endMinute: toMin(schedule.endTime), breaks };
}

/** Resolve leave against the same assigned shifts and schedules used by check-in. */
export async function calculateScheduledAnnualLeave(input: AnnualLeaveCalculationInput) {
  const start = new Date(`${input.start_date}T00:00:00Z`);
  const end = new Date(`${input.end_date}T00:00:00Z`);
  const length = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  if (!Number.isFinite(length) || length < 1 || length > 366) throw new ValidationError('Select a valid range of up to 366 days');
  if (input.period !== 'daily' && length !== 1) throw new ValidationError('Hourly and half leave must be for one shift date');
  if (input.period === 'hourly' && (input.start_minute === undefined || input.end_minute === undefined)) throw new ValidationError('Enter the hourly leave start and end times');
  if (input.period === 'half' && (input.start_minute === undefined) !== (input.end_minute === undefined)) throw new ValidationError('Enter both the half shift start and end times');
  const shifts: ScheduledLeaveShift[] = [];
  for (let offset = 0; offset < length; offset++) {
    const day = new Date(start.getTime() + offset * 86400000);
    const shift = await resolveScheduledLeaveShift(input.employee_id, day);
    if (shift) shifts.push(shift);
  }
  if (!shifts.length) throw new ValidationError('The selected dates have no scheduled working time');
  const period: AnnualLeavePeriod = input.period === 'hourly'
    ? { kind: 'hourly', startMinute: input.start_minute!, endMinute: input.end_minute! }
    : input.period === 'half'
      ? { kind: 'half', startMinute: input.start_minute, endMinute: input.end_minute }
      : { kind: 'daily' };
  try { return calculateAnnualLeaveForShifts(shifts, period); }
  catch (error) { throw new ValidationError((error as Error).message); }
}
