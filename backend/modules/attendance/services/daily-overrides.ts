import type { Prisma } from '@prisma/client';
import { scheduleFromShift, type Resolved, shiftExtra } from './web-attendance-rules.js';

type DailyOverride = Resolved & { date: string; shiftCode: string; shiftTitle: string; totalShiftHours: number };

export const overrideSelect = {
  date: true, state: true,
  shift: { select: {
    id: true, name: true, code: true, deleted_at: true, notes: true, time_table: true,
    start_time: true, end_time: true, break_start: true, break_end: true,
    required_hours: true, late_grace_minutes: true, early_leave_grace_minutes: true,
  } },
} as const;

type OverrideRow = Prisma.attendance_schedule_overridesGetPayload<{ select: typeof overrideSelect }>;

export async function loadScheduleOverrides(db: Prisma.TransactionClient, employeeId: string, from: string, to: string) {
  const rows = await db.attendance_schedule_overrides.findMany({
    where: { employee_id: employeeId, date: { gte: new Date(from), lte: new Date(to) } },
    take: 31,
    select: overrideSelect,
  });
  return toDailyOverrides(rows);
}

export function toDailyOverrides(rows: OverrideRow[]) {
  return rows.flatMap<DailyOverride>(({ date, state, shift }) => {
    const day = date.toISOString().slice(0, 10);
    if (state === 'off') return [{
      date: day, source: 'assignment' as const, shiftCode: 'OFF', shiftTitle: 'OFF (Rest Day)',
      isOff: true, startTime: '', endTime: '', totalShiftHours: 0,
    }];
    if (state !== 'shift' || !shift || shift.deleted_at) return [];
    // The managed shift editor stores its edited windows and code in notes.
    const extra = shiftExtra(shift);
    const time_table = Array.isArray(extra.time_table) && extra.time_table.length ? extra.time_table : shift.time_table;
    return [{
      ...scheduleFromShift({ ...shift, time_table }, 'assignment'), date: day, shiftTitle: shift.name,
      shiftCode: extra.code || shift.code || shift.name, totalShiftHours: Number(shift.required_hours ?? 8),
    }];
  });
}
