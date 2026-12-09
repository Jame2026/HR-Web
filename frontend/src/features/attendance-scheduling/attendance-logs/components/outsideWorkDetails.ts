/**
 * Every note shape that marks an attendance record as outside work. Rows are
 * written by three different services, so the markers differ:
 * - outside-work-attendance.service.ts: `Outside work: <task> (...)`
 * - split-day-attendance.service.ts: `[Work location] Outside` / `[Work location] Office + Outside`
 *   and `[Outside session <id>] Check-in|Check-out <time>`
 * - self-attendance.service.ts: `[Checkout location] Outside`
 * Plain `[Checkout location] Office` and `Outside session ... ended at office ...`
 * must NOT match, which is why `Office` alone is not accepted.
 */
const OUTSIDE_WORK_MARKERS = [
  /^outside work:/im,
  /\[work location\] (?:office \+ )?outside\b/i,
  /\[outside session /i,
  /\[checkout location\] outside\b/i,
];

export function isOutsideWorkAttendance(record: { notes?: string | null }): boolean {
  const notes = record.notes;
  if (!notes) return false;
  return OUTSIDE_WORK_MARKERS.some((marker) => marker.test(notes));
}
