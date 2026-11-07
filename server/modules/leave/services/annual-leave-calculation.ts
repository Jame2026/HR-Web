/** A scheduled interval in minutes from the start of its shift date. */
export interface ScheduledLeaveShift {
  startMinute: number;
  endMinute: number;
  breaks?: Array<{ startMinute: number; endMinute: number }>;
}

export type AnnualLeavePeriod =
  | { kind: 'daily' }
  | { kind: 'half' }
  | { kind: 'hourly'; startMinute: number; endMinute: number };

/** Deduct one day for eight working hours; times may cross midnight. */
export function calculateAnnualLeave(shift: ScheduledLeaveShift, period: AnnualLeavePeriod) {
  const normalizeEnd = (start: number, end: number) => end <= start ? end + 1440 : end;
  const start = shift.startMinute;
  const end = normalizeEnd(start, shift.endMinute);
  if (![start, shift.endMinute].every(Number.isInteger) || start < 0 || start >= 1440 || shift.endMinute < 0 || shift.endMinute >= 1440 || end - start > 1440) {
    throw new Error('Invalid shift time');
  }
  let working: Array<[number, number]> = [[start, end]];
  for (const item of shift.breaks ?? []) {
    if (![item.startMinute, item.endMinute].every(Number.isInteger) || item.startMinute < 0 || item.startMinute >= 1440 || item.endMinute < 0 || item.endMinute >= 1440) throw new Error('Invalid break time');
    let from = item.startMinute;
    if (from < start && end > 1440) from += 1440;
    const to = normalizeEnd(from, item.endMinute + (from >= 1440 ? 1440 : 0));
    working = working.flatMap(([a, b]) => to <= a || from >= b ? [[a, b]] : [[a, Math.max(a, from)], [Math.min(b, to), b]].filter(([x, y]) => y > x) as Array<[number, number]>);
  }
  const total = working.reduce((sum, [a, b]) => sum + b - a, 0);
  if (!total) throw new Error('Shift has no working time');
  let minutes = total;
  if (period.kind === 'half') minutes = total / 2;
  if (period.kind === 'hourly') {
    if (![period.startMinute, period.endMinute].every(Number.isInteger) || period.startMinute < 0 || period.startMinute >= 1440 || period.endMinute < 0 || period.endMinute >= 1440 || period.startMinute === period.endMinute) throw new Error('Invalid leave time');
    let from = period.startMinute;
    if (from < start && end > 1440) from += 1440;
    const to = normalizeEnd(from, period.endMinute + (from >= 1440 ? 1440 : 0));
    if (from < start || to > end) throw new Error('Leave time must be within the shift');
    minutes = working.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, to) - Math.max(a, from)), 0);
    if (!minutes) throw new Error('Leave must include working time');
  }
  return { workingMinutes: minutes, days: minutes / 480 };
}

/** Sum scheduled shifts in the requested date range. Days without a shift deduct nothing. */
export function calculateAnnualLeaveForShifts(shifts: ScheduledLeaveShift[], period: AnnualLeavePeriod) {
  if (period.kind !== 'daily' && shifts.length !== 1) throw new Error('Hourly and half leave require one scheduled shift');
  const workingMinutes = shifts.reduce((total, shift) => total + calculateAnnualLeave(shift, period).workingMinutes, 0);
  return { workingMinutes, days: workingMinutes / 480 };
}
