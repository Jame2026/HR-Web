interface Input {
  start: number | null; end: number | null; clockIn: number | null; clockOut: number | null;
  lateGrace?: number; earlyGrace?: number; lateCountMode?: "from_start" | "after_grace";
  storedLate?: number; storedEarly?: number; status: string; isOff?: boolean; lateExempt?: boolean;
}

/** Resolve punch deviations on the shift timeline, including after-midnight punches. */
export function attendanceTiming(input: Input) {
  const { start, end } = input;
  const overnight = start !== null && end !== null && end <= start;
  const normalize = (minute: number | null) => minute !== null && overnight && minute < start! - 720 ? minute + 1440 : minute;
  const clockIn = normalize(input.clockIn);
  const clockOut = normalize(input.clockOut);
  const scheduledEnd = end === null ? null : end + (overnight ? 1440 : 0);
  const canMeasureLate = clockIn !== null && start !== null;
  const rawLate = canMeasureLate ? Math.max(0, Math.floor(clockIn - start)) : 0;
  const isLate = !input.lateExempt && !input.isOff && input.clockIn !== null && (canMeasureLate ? rawLate > (input.lateGrace ?? 15) : input.status === "late" || (input.storedLate ?? 0) > 0);
  const lateMinutes = !isLate ? 0 : canMeasureLate
    ? input.lateCountMode === "after_grace" ? Math.max(0, rawLate - (input.lateGrace ?? 15)) : rawLate
    : input.storedLate || 0;
  const canMeasureEarly = clockOut !== null && scheduledEnd !== null;
  const earlyMinutes = input.isOff || input.clockOut === null ? 0 : canMeasureEarly ? Math.max(0, Math.floor(scheduledEnd - clockOut) - (input.earlyGrace ?? 0)) : input.storedEarly || 0;
  return { isLate, lateMinutes, isEarlyLeave: earlyMinutes > 0, earlyMinutes, clockOutMin: clockOut, scheduledEndMin: scheduledEnd };
}
