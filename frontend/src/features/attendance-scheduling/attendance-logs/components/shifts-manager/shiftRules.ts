import type { ManagedShift, ShiftTimeTableRow } from "./types";

const DAY_MINUTES = 1440;
const LATE_EXAMPLE_MARGIN = 5;

export const SHIFT_COLORS = ["#2563EB", "#0F766E", "#EA580C", "#DB2777", "#475569"] as const;

export type LateCountMode = "from_start" | "after_grace";
export type ShiftWindow = Pick<ShiftTimeTableRow, "id" | "time_in" | "time_out">;
/** "company" leaves the site or company break in charge. */
export type BreakMode = "own" | "company" | "none";

export interface ShiftFormValues {
  code: string;
  name: string;
  color: string;
  mustCheckIn: boolean;
  mustCheckOut: boolean;
  windows: ShiftWindow[];
  /** The break applies to single-window shifts; between windows the gap is already unpaid. */
  breakMode: BreakMode;
  breakFrom: string;
  breakTo: string;
  /** Assumed length of the company break, used for the work-hours total. */
  companyMinutes: number;
  lateGrace: number;
  earlyGrace: number;
  lateCountMode: LateCountMode;
  deductLate: boolean;
  deductEarly: boolean;
  remark: string;
}

/** Accepts "09:00", "09:00:00" or "09:00 AM" and returns "HH:MM", or "" when unreadable. */
export function toClock24(value?: string | null): string {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i.exec(value?.trim() ?? "");
  if (!match) return "";
  const period = match[3]?.toUpperCase();
  let hours = Number(match[1]);
  if (period === "PM" && hours < 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;
  return `${String(hours).padStart(2, "0")}:${match[2]}`;
}

export function minutesOfDay(value: string): number | null {
  const clock = toClock24(value);
  if (!clock) return null;
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
}

const wrapDay = (minutes: number) => ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;

function span(window: ShiftWindow) {
  const start = minutesOfDay(window.time_in);
  const end = minutesOfDay(window.time_out);
  if (start === null || end === null) return null;
  return { start, duration: wrapDay(end - start) };
}

export const windowMinutes = (window: ShiftWindow) => span(window)?.duration ?? 0;

type BreakValues = Pick<ShiftFormValues, "windows" | "breakMode" | "breakFrom" | "breakTo" | "companyMinutes">;

function breakSpan({ windows, breakMode, breakFrom, breakTo }: BreakValues) {
  if (breakMode !== "own" || windows.length !== 1) return null;
  return span({ id: "break", time_in: breakFrom, time_out: breakTo });
}

export function breakMinutes(values: BreakValues): number {
  if (values.breakMode === "company" && values.windows.length === 1) return values.companyMinutes;
  return breakSpan(values)?.duration ?? 0;
}

export function isBreakInvalid(values: BreakValues): boolean {
  if (values.breakMode !== "own" || values.windows.length !== 1) return false;
  const shift = span(values.windows[0]);
  const rest = breakSpan(values);
  if (!shift || !rest?.duration) return true;
  return wrapDay(rest.start - shift.start) + rest.duration > shift.duration;
}

export const totalWorkMinutes = (values: BreakValues) =>
  Math.max(0, values.windows.reduce((total, window) => total + windowMinutes(window), 0) - breakMinutes(values));

export const toWorkHours = (minutes: number) => Math.round((minutes / 60) * 100) / 100;

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!rest) return `${hours}h`;
  return hours ? `${hours}h ${rest}m` : `${rest}m`;
}

export function formatClock(minutes: number): string {
  const ofDay = wrapDay(minutes);
  const hours = Math.floor(ofDay / 60);
  const rest = String(ofDay % 60).padStart(2, "0");
  return `${hours % 12 || 12}:${rest} ${hours >= 12 ? "PM" : "AM"}`;
}

/** True when the window ends at or after midnight, or starts on the day after the first window. */
export function isNextDay(window: ShiftWindow, firstWindow: ShiftWindow): boolean {
  const current = span(window);
  const first = span(firstWindow);
  if (!current || !first) return false;
  return current.start + current.duration >= DAY_MINUTES || current.start < first.start;
}

/** Pieces of a window on a midnight-to-midnight bar, in minutes. */
export function barSegments(window: ShiftWindow): { from: number; to: number }[] {
  const current = span(window);
  if (!current?.duration) return [];
  const end = current.start + current.duration;
  if (end <= DAY_MINUTES) return [{ from: current.start, to: end }];
  return [{ from: current.start, to: DAY_MINUTES }, { from: 0, to: end - DAY_MINUTES }];
}

function overlaps(first: ShiftWindow, second: ShiftWindow): boolean {
  const a = span(first);
  const b = span(second);
  if (!a?.duration || !b?.duration) return false;
  return wrapDay(b.start - a.start) < a.duration || wrapDay(a.start - b.start) < b.duration;
}

export const overlapsAnother = (window: ShiftWindow, windows: ShiftWindow[]) =>
  windows.some((other) => other !== window && overlaps(window, other));

export const hasOverlap = (windows: ShiftWindow[]) => windows.some((window) => overlapsAnother(window, windows));

export function lateExample(startMinutes: number, grace: number, mode: LateCountMode) {
  return {
    onTimeUntil: startMinutes + grace,
    arrival: startMinutes + grace + LATE_EXAMPLE_MARGIN,
    countedMinutes: mode === "after_grace" ? LATE_EXAMPLE_MARGIN : grace + LATE_EXAMPLE_MARGIN,
  };
}

export function validateShift(values: ShiftFormValues) {
  return {
    code: !values.code.trim(),
    name: !values.name.trim(),
    color: !/^#[0-9a-f]{6}$/i.test(values.color),
    overlap: hasOverlap(values.windows),
    zeroHours: values.windows.some((window) => windowMinutes(window) === 0) || totalWorkMinutes(values) === 0,
    breakTime: isBreakInvalid(values),
  };
}

function savedWindows(shift: ManagedShift): ShiftWindow[] {
  if (shift.time_table?.length) {
    return shift.time_table.map((row, index) => ({
      id: row.id || String(index + 1),
      time_in: toClock24(row.time_in),
      time_out: toClock24(row.time_out),
    }));
  }
  // Older shifts have no time table; keep their stored times instead of the new-shift default.
  return [{ id: "1", time_in: toClock24(shift.start_time), time_out: toClock24(shift.end_time) }];
}

const DEFAULT_BREAK = { breakFrom: "12:00", breakTo: "13:00", companyMinutes: 60 };

function savedBreak(shift: ManagedShift, windows: ShiftWindow[]) {
  const from = toClock24(shift.break_start);
  const to = toClock24(shift.break_end);
  if (from && to) {
    return from === to
      ? { ...DEFAULT_BREAK, breakMode: "none" as const }
      : { ...DEFAULT_BREAK, breakMode: "own" as const, breakFrom: from, breakTo: to };
  }
  // Nothing saved yet: keep the company break, and the work hours the shift was set up with.
  const paidMinutes = Math.round((shift.total_work_hours || 0) * 60);
  const companyMinutes = shift.time_table?.[0]?.break_minutes
    ?? (paidMinutes ? Math.max(0, windowMinutes(windows[0]) - paidMinutes) : 0);
  return { ...DEFAULT_BREAK, breakMode: "company" as const, companyMinutes };
}

export function initialShiftValues(shift?: ManagedShift | null): ShiftFormValues {
  const windows = shift ? savedWindows(shift) : [{ id: "1", time_in: "09:00", time_out: "18:00" }];
  const rest = shift ? savedBreak(shift, windows) : { ...DEFAULT_BREAK, breakMode: "own" as const };
  return {
    ...rest,
    windows,
    code: shift?.code ?? "",
    name: shift?.name ?? "",
    color: shift?.color ?? SHIFT_COLORS[0],
    mustCheckIn: shift?.must_mark_check_in ?? true,
    mustCheckOut: shift?.must_mark_check_out ?? true,
    lateGrace: shift?.late_grace_minutes ?? 15,
    earlyGrace: shift?.early_leave_grace_minutes ?? 0,
    lateCountMode: shift?.late_count_mode ?? "from_start",
    deductLate: shift?.deduct_late_from_hours ?? false,
    deductEarly: shift?.deduct_early_from_hours ?? false,
    remark: shift?.remark ?? "",
  };
}

export function toManagedShift(values: ShiftFormValues, id: string): ManagedShift {
  const rest = breakMinutes(values);
  const windows = values.windows.map((window) => ({
    ...window, break_minutes: rest, total_work_hours: toWorkHours(Math.max(0, windowMinutes(window) - rest)),
  }));
  const [first] = windows;
  // Null lets the gap between windows apply; two equal times record "no break".
  let shiftBreak: Pick<ManagedShift, "break_start" | "break_end"> = { break_start: null, break_end: null };
  if (windows.length === 1 && values.breakMode === "own") {
    shiftBreak = { break_start: values.breakFrom, break_end: values.breakTo };
  } else if (windows.length === 1 && values.breakMode === "none") {
    shiftBreak = { break_start: first.time_in, break_end: first.time_in };
  }
  return {
    id,
    code: values.code.trim().toUpperCase(),
    name: values.name.trim(),
    color: values.color,
    time_display: windows.map((window) => `${window.time_in} - ${window.time_out}`).join(" / "),
    total_work_hours: toWorkHours(totalWorkMinutes(values)),
    ...shiftBreak,
    must_mark_check_in: values.mustCheckIn,
    must_mark_check_out: values.mustCheckOut,
    late_grace_minutes: values.lateGrace,
    early_leave_grace_minutes: values.earlyGrace,
    late_count_mode: values.lateCountMode,
    deduct_late_from_hours: values.deductLate,
    deduct_early_from_hours: values.deductEarly,
    time_table: windows,
    remark: values.remark.trim(),
  };
}
