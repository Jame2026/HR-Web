import { AttendanceRepository, attendanceRepository } from '../repositories/attendance.repository.js';
import { UnitOfWork, unitOfWork } from '../../../models/unit-of-work.js';
import { PunchCalculationParams } from '../types/attendance.types.js';
import { toMinutes, formatTimeStr, timeStrToDate } from '../../../utils/time.js';
import { attendance_records } from '@prisma/client';

type PunchResult = { updatePayload: Record<string, any>; ignored: boolean; description: string };
type PunchContext = {
  employeeName: string; timeStr: string; punchMinutes: number; startMin: number;
  breakStartMin: number; breakEndMin: number; endMin: number;
  morningOutStartMin: number; morningOutEndMin: number;
  afternoonInStartMin: number; afternoonInEndMin: number;
  lateGraceMin: number; earlyGraceMin: number; fourPunchNote: string;
  deviceSerial?: string; is4Punch: boolean;
};

function result(updatePayload: Record<string, any>, description: string): PunchResult {
  return { updatePayload, ignored: false, description };
}
function cappedHours(minutes: number, cap: number): number {
  return Math.min(cap, Math.max(0, Number.parseFloat((minutes / 60).toFixed(2))));
}
function beyondGrace(minutes: number, grace: number): number {
  return minutes > grace ? minutes - grace : 0;
}

function punchContext(params: PunchCalculationParams): PunchContext {
  const { employee, timeStr, deviceSerial } = params;
  const site = employee.work_locations;
  const branch = employee.branches;
  const shift = employee.shifts;
  const configuredTime = (shiftTime: Date | null | undefined, siteTime: Date | null | undefined, branchTime: Date | null | undefined, fallback: string) => {
    const selected = shiftTime ?? siteTime ?? branchTime;
    return selected ? formatTimeStr(selected) : fallback;
  };
  const siteTime = (siteValue: Date | null | undefined, branchValue: Date | null | undefined, fallback: string) => {
    const selected = siteValue ?? branchValue;
    return selected ? formatTimeStr(selected) : fallback;
  };
  return {
    employeeName: `${employee.first_name} ${employee.last_name}`, timeStr, deviceSerial,
    punchMinutes: toMinutes(timeStr),
    startMin: toMinutes(configuredTime(shift?.start_time, site?.work_start_time, branch?.work_start_time, '07:30:00')),
    breakStartMin: toMinutes(configuredTime(shift?.break_start, site?.break_start_time, branch?.break_start_time, '12:00:00')),
    breakEndMin: toMinutes(configuredTime(shift?.break_end, site?.break_end_time, branch?.break_end_time, '13:00:00')),
    endMin: toMinutes(configuredTime(shift?.end_time, site?.work_end_time, branch?.work_end_time, '17:00:00')),
    morningOutStartMin: toMinutes(siteTime(site?.morning_check_out_start, branch?.morning_check_out_start, '10:00:00')),
    morningOutEndMin: toMinutes(siteTime(site?.morning_check_out_end, branch?.morning_check_out_end, '12:00:00')),
    afternoonInStartMin: toMinutes(siteTime(site?.afternoon_check_in_start, branch?.afternoon_check_in_start, '12:00:00')),
    afternoonInEndMin: toMinutes(siteTime(site?.afternoon_check_in_end, branch?.afternoon_check_in_end, '14:00:00')),
    is4Punch: site?.is_four_punch_enabled ?? branch?.is_four_punch_enabled ?? true,
    lateGraceMin: shift?.late_grace_minutes ?? site?.late_grace_minutes ?? branch?.late_grace_minutes ?? 15,
    earlyGraceMin: shift?.early_leave_grace_minutes ?? site?.early_leave_grace_minutes ?? branch?.early_leave_grace_minutes ?? 0,
    fourPunchNote: `ZKTeco 4-Punch (${site?.name || branch?.name || 'Branch'})`,
  };
}

function twoPunch(record: attendance_records | null, ctx: PunchContext): PunchResult {
  const { punchMinutes, timeStr, employeeName } = ctx;
  if (!record?.clock_in) {
    const lateMinutes = beyondGrace(Math.max(0, punchMinutes - ctx.startMin), ctx.lateGraceMin);
    const status = lateMinutes > 0 ? 'late' : 'ontime';
    return result({ clock_in: timeStrToDate(timeStr), status, late_minutes: lateMinutes, notes: `ZKTeco Cloud (${ctx.deviceSerial || 'ADMS'})` },
      `[CLOCK-IN] ${employeeName} at ${timeStr} (${status})`);
  }
  const breakDuration = Math.max(0, ctx.breakEndMin - ctx.breakStartMin);
  const hoursWorked = cappedHours(punchMinutes - toMinutes(record.clock_in) - breakDuration, 8);
  const earlyLeaveMinutes = beyondGrace(Math.max(0, ctx.endMin - punchMinutes), ctx.earlyGraceMin);
  return result({ clock_out: timeStrToDate(timeStr), hours_worked: hoursWorked, early_leave_minutes: earlyLeaveMinutes },
    `[CLOCK-OUT] ${employeeName} at ${timeStr} (${hoursWorked}h)`);
}

function morningIn(ctx: PunchContext): PunchResult {
  const lateMinutes = beyondGrace(Math.max(0, ctx.punchMinutes - ctx.startMin), ctx.lateGraceMin);
  const status = lateMinutes > 0 ? 'late' : 'ontime';
  return result({ clock_in: timeStrToDate(ctx.timeStr), status, late_minutes: lateMinutes, notes: ctx.fourPunchNote },
    `[PUNCH 1: MORNING IN] ${ctx.employeeName} at ${ctx.timeStr} (Status: ${status})`);
}
function isMorningOut(record: attendance_records, ctx: PunchContext): boolean {
  const punch = ctx.punchMinutes;
  const inWindow = punch >= ctx.morningOutStartMin && punch <= ctx.morningOutEndMin;
  const preferMorningOut = punch === ctx.morningOutEndMin && record.clock_in && !record.break_out;
  return !record.break_out && Boolean(preferMorningOut || (inWindow && punch < ctx.afternoonInStartMin) || punch < ctx.breakEndMin);
}
function morningOut(record: attendance_records, ctx: PunchContext): PunchResult {
  const earlyMinutes = beyondGrace(Math.max(0, ctx.breakStartMin - ctx.punchMinutes), ctx.earlyGraceMin);
  const morningHours = record.clock_in ? cappedHours(ctx.punchMinutes - toMinutes(record.clock_in), 4) : 0;
  return result({ break_out: timeStrToDate(ctx.timeStr), early_leave_minutes: earlyMinutes, hours_worked: morningHours },
    `[PUNCH 2: LUNCH OUT] ${ctx.employeeName} at ${ctx.timeStr} (Early: ${earlyMinutes}m, Morning: ${morningHours}h)`);
}
function isAfternoonIn(record: attendance_records, ctx: PunchContext): boolean {
  const inWindow = ctx.punchMinutes >= ctx.afternoonInStartMin && ctx.punchMinutes <= ctx.afternoonInEndMin;
  return !record.break_in && (inWindow || Boolean(record.break_out && ctx.punchMinutes < ctx.endMin));
}
function afternoonIn(record: attendance_records, ctx: PunchContext): PunchResult {
  const afternoonLateMinutes = beyondGrace(Math.max(0, ctx.punchMinutes - ctx.breakEndMin), ctx.lateGraceMin);
  const isAfternoonLate = afternoonLateMinutes > 0;
  const status = isAfternoonLate || record.status === 'late' ? 'late' : 'ontime';
  return result({ break_in: timeStrToDate(ctx.timeStr), late_minutes: (record.late_minutes || 0) + afternoonLateMinutes,
    status, notes: record.notes || ctx.fourPunchNote },
    `[PUNCH 3: AFTERNOON IN] ${ctx.employeeName} at ${ctx.timeStr} (Status: ${isAfternoonLate ? 'late' : 'ontime'})`);
}
function finalOut(record: attendance_records, ctx: PunchContext): PunchResult {
  const morningHours = record.clock_in && record.break_out
    ? cappedHours(toMinutes(record.break_out) - toMinutes(record.clock_in), 4) : 0;
  const afternoonHours = record.break_in ? cappedHours(ctx.punchMinutes - toMinutes(record.break_in), 4) : 0;
  const totalHours = Number.parseFloat((morningHours + afternoonHours).toFixed(2));
  const earlyLeaveMinutes = beyondGrace(Math.max(0, ctx.endMin - ctx.punchMinutes), ctx.earlyGraceMin);
  return result({ clock_out: timeStrToDate(ctx.timeStr), hours_worked: totalHours, early_leave_minutes: earlyLeaveMinutes },
    `[PUNCH 4: FINAL OUT] ${ctx.employeeName} at ${ctx.timeStr} (Morning: ${morningHours}h, Afternoon: ${afternoonHours}h, Total: ${totalHours}h)`);
}
function fourPunch(record: attendance_records | null, ctx: PunchContext): PunchResult {
  if (!record?.clock_in) return morningIn(ctx);
  if (isMorningOut(record, ctx)) return morningOut(record, ctx);
  if (isAfternoonIn(record, ctx)) return afternoonIn(record, ctx);
  return finalOut(record, ctx);
}

export class AttendanceService {
  constructor(
    private readonly attendanceRepo: AttendanceRepository = attendanceRepository,
    private readonly uow: UnitOfWork = unitOfWork
  ) {}

  /** Evaluates a biometric or digital punch against employee shift rules. */
  calculatePunch(existingRecord: attendance_records | null, params: PunchCalculationParams): PunchResult {
    const ctx = punchContext(params);
    return ctx.is4Punch ? fourPunch(existingRecord, ctx) : twoPunch(existingRecord, ctx);
  }
}

export const attendanceService = new AttendanceService();
