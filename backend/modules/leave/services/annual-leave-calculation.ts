/** A scheduled interval in minutes from the start of its shift date. */
export interface ScheduledLeaveShift {
  startMinute: number;
  endMinute: number;
  breaks?: Array<{ startMinute: number; endMinute: number }>;
}

export type AnnualLeavePeriod =
  | { kind: 'daily' }
  | { kind: 'half'; startMinute?: number; endMinute?: number }
  | { kind: 'hourly'; startMinute: number; endMinute: number };

function normalizeEnd(start: number, end: number) {
  return end <= start ? end + 1440 : end;
}

function isMinuteOfDay(value: number) {
  return Number.isInteger(value) && value >= 0 && value < 1440;
}

function calculateHourlyLeaveMinutes(working: Array<[number, number]>, start: number, end: number, period: Extract<AnnualLeavePeriod, { kind: 'hourly' }>) {
  if (![period.startMinute, period.endMinute].every(isMinuteOfDay) || period.startMinute === period.endMinute) throw new Error('Invalid leave time');
  let from = period.startMinute;
  if (from < start && end > 1440) from += 1440;
  const to = normalizeEnd(from, period.endMinute + (from >= 1440 ? 1440 : 0));
  if (from < start || to > end) throw new Error('Leave time must be within the shift');
  const minutes = working.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, to) - Math.max(a, from)), 0);
  if (!minutes) throw new Error('Leave must include working time');
  return minutes;
}

function subtractScheduledBreaks(shift: ScheduledLeaveShift, start: number, end: number): Array<[number, number]> {
  let working: Array<[number, number]> = [[start, end]];
  for (const item of shift.breaks ?? []) {
    if (![item.startMinute, item.endMinute].every(isMinuteOfDay)) throw new Error('Invalid break time');
    let from = item.startMinute;
    if (from < start && end > 1440) from += 1440;
    const to = normalizeEnd(from, item.endMinute + (from >= 1440 ? 1440 : 0));
    working = working.flatMap(([a, b]) => to <= a || from >= b ? [[a, b]] : [[a, Math.max(a, from)], [Math.min(b, to), b]].filter(([x, y]) => y > x) as Array<[number, number]>);
  }
  return working;
}

/** Deduct one day for eight working hours; times may cross midnight. */
export function calculateAnnualLeave(shift: ScheduledLeaveShift, period: AnnualLeavePeriod) {
  const start = shift.startMinute;
  const end = normalizeEnd(start, shift.endMinute);
  if (![start, shift.endMinute].every(isMinuteOfDay) || end - start > 1440) {
    throw new Error('Invalid shift time');
  }
  const working = subtractScheduledBreaks(shift, start, end);
  const total = working.reduce((sum, [a, b]) => sum + b - a, 0);
  if (!total) throw new Error('Shift has no working time');
  let minutes = total;
  if (period.kind === 'half') {
    // A half shift always deducts half the shift. Its optional times only record which half
    // was taken, so they are validated against the shift but do not change the deduction.
    if (period.startMinute !== undefined && period.endMinute !== undefined) {
      calculateHourlyLeaveMinutes(working, start, end, { kind: 'hourly', startMinute: period.startMinute, endMinute: period.endMinute });
    }
    minutes = total / 2;
  }
  if (period.kind === 'hourly') minutes = calculateHourlyLeaveMinutes(working, start, end, period);
  return { workingMinutes: minutes, days: minutes / 480 };
}

/** Sum scheduled shifts in the requested date range. Days without a shift deduct nothing. */
export function calculateAnnualLeaveForShifts(shifts: ScheduledLeaveShift[], period: AnnualLeavePeriod) {
  if (period.kind !== 'daily' && shifts.length !== 1) throw new Error('Hourly and half leave require one scheduled shift');
  const workingMinutes = shifts.reduce((total, shift) => total + calculateAnnualLeave(shift, period).workingMinutes, 0);
  return { workingMinutes, days: workingMinutes / 480 };
}
