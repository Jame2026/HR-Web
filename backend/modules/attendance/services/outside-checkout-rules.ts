import { hoursWorked, zonedParts } from './web-attendance-rules.js';

export interface OutsideCheckoutGate {
  hasClockOut: boolean;
  hasActiveOutsideSession: boolean;
  taskBlocked: boolean;
}

interface BlockedReason {
  when: (gate: OutsideCheckoutGate) => boolean;
  message: string;
}

const BLOCKED_REASONS: readonly BlockedReason[] = [
  { when: (gate) => gate.hasClockOut, message: 'You have already checked out today.' },
  { when: (gate) => gate.hasActiveOutsideSession, message: 'End your active outside session before finishing the workday.' },
  { when: (gate) => gate.taskBlocked, message: 'You have Working Outside today. Check out of it before finishing the workday.' },
];

export function outsideCheckoutBlockedReason(gate: OutsideCheckoutGate): string | null {
  return BLOCKED_REASONS.find((reason) => reason.when(gate))?.message ?? null;
}

export function canCheckOutOutside(gate: OutsideCheckoutGate): boolean {
  return outsideCheckoutBlockedReason(gate) === null;
}

export function earlyLeaveForCheckout(
  hasClockIn: boolean,
  early: { earlyMinutes: number; isEarly: boolean }
): { earlyMinutes: number; isEarly: boolean } {
  return hasClockIn ? { earlyMinutes: early.earlyMinutes, isEarly: early.isEarly } : { earlyMinutes: 0, isEarly: false };
}

export interface CompletedOutsideSessionLike {
  work_status?: string | null;
  work_checked_in_at?: Date | string | null;
  work_checked_out_at?: Date | string | null;
}

function toValidDate(value: Date | string): Date | null {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toDate(value: Date | string | null | undefined): Date | null {
  return value ? toValidDate(value) : null;
}

function toSeconds(hhmmss: string): number {
  const [h = '0', m = '0', s = '0'] = hhmmss.split(':');
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

const OUTSIDE_CHECKOUT_MARKER = '[Checkout location] Outside';
const SAME_DAY_EPOCH = '1970-01-01T';

interface BreakWindow {
  breakStart: string;
  breakEnd: string;
}

interface DayFinish<T> {
  row: T;
  clockOutTime: string;
  finishedAtMs: number;
}

function wallClockTime(instant: Date): string {
  return instant.toISOString().slice(11, 19);
}

function leavesBeforeArrival(arrivalSeconds: number | null, clockOutTime: string): boolean {
  return arrivalSeconds !== null && toSeconds(clockOutTime) < arrivalSeconds;
}

function sessionSpanOnDay<T extends CompletedOutsideSessionLike>(
  row: T,
  dateYmd: string,
  timeZone: string,
): Pick<DayFinish<T>, 'clockOutTime' | 'finishedAtMs'> | null {
  const checkedInAt = toDate(row.work_checked_in_at);
  const checkedOutAt = toDate(row.work_checked_out_at);
  if (!checkedInAt || !checkedOutAt) return null;
  const startedOnDay = zonedParts(checkedInAt, timeZone).ymd === dateYmd;
  const finished = zonedParts(checkedOutAt, timeZone);
  const finishedOnDay = finished.ymd === dateYmd;
  return startedOnDay && finishedOnDay ? { clockOutTime: finished.time, finishedAtMs: checkedOutAt.getTime() } : null;
}

function completedSessionForDay<T extends CompletedOutsideSessionLike>(
  row: T,
  dateYmd: string,
  timeZone: string,
  arrivalSeconds: number | null,
): DayFinish<T> | null {
  if (row.work_status !== 'checked_out') return null;
  const span = sessionSpanOnDay(row, dateYmd, timeZone);
  if (!span) return null;
  return leavesBeforeArrival(arrivalSeconds, span.clockOutTime) ? null : { row, ...span };
}

function laterFinish<T>(current: DayFinish<T> | null, next: DayFinish<T>): DayFinish<T> {
  return current === null || next.finishedAtMs > current.finishedAtMs ? next : current;
}

export function pickCompletedOutsideWorkForDay<T extends CompletedOutsideSessionLike>(
  rows: T[],
  dateYmd: string,
  timeZone: string,
  clockInTime?: string | null,
): { row: T; clockOutTime: string } | null {
  const arrivalSeconds = clockInTime ? toSeconds(clockInTime) : null;
  const latest = rows
    .map((row) => completedSessionForDay(row, dateYmd, timeZone, arrivalSeconds))
    .filter((finish): finish is DayFinish<T> => finish !== null)
    .reduce<DayFinish<T> | null>((current, next) => laterFinish(current, next), null);
  return latest ? { row: latest.row, clockOutTime: latest.clockOutTime } : null;
}

function hoursForCheckout(
  arrivalSeconds: number | null,
  clockOutTime: string,
  storedHours: unknown,
  breakWindow?: BreakWindow,
): unknown {
  if (arrivalSeconds === null) return storedHours;
  if (storedHours != null) return storedHours;
  if (breakWindow === undefined) return storedHours;
  return hoursWorked(arrivalSeconds, toSeconds(clockOutTime), breakWindow.breakStart, breakWindow.breakEnd);
}

function withOutsideMarker(notes: string | null): string {
  if (notes?.includes(OUTSIDE_CHECKOUT_MARKER)) return notes;
  return notes ? `${notes}\n${OUTSIDE_CHECKOUT_MARKER}` : OUTSIDE_CHECKOUT_MARKER;
}

export function applyCompletedOutsideCheckoutToRow<T extends {
  clock_in: Date | null;
  clock_out: Date | null;
  hours_worked: unknown;
  notes: string | null;
  current_status?: string | null;
}>(
  row: T,
  clockOutTime: string | null | undefined,
  breakWindow?: BreakWindow,
): T {
  if (row.clock_out || !clockOutTime) return row;
  const arrivalSeconds = row.clock_in ? toSeconds(wallClockTime(row.clock_in)) : null;
  if (leavesBeforeArrival(arrivalSeconds, clockOutTime)) return row;
  return {
    ...row,
    clock_out: new Date(`${SAME_DAY_EPOCH}${clockOutTime}Z`),
    current_status: 'checked_out',
    hours_worked: hoursForCheckout(arrivalSeconds, clockOutTime, row.hours_worked, breakWindow),
    notes: withOutsideMarker(row.notes),
  };
}

type MediaKind = 'image' | 'video' | 'file';

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'heic', 'heif', 'avif']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'webm', 'avi', 'm4v', 'mkv']);

function extensionOf(value: string): string {
  const pathOnly = value.split(/[?#]/)[0].trim();
  const match = /\.([a-z0-9]+)$/i.exec(pathOnly);
  return match ? match[1].toLowerCase() : '';
}

function mediaKindFor(extension: string): MediaKind {
  if (IMAGE_EXTENSIONS.has(extension)) return 'image';
  if (VIDEO_EXTENSIONS.has(extension)) return 'video';
  return 'file';
}

export function outsideMediaEntry(attachment: { name: string; url: string }): {
  url: string;
  name: string;
  type: MediaKind;
} {
  const extension = extensionOf(attachment.name) || extensionOf(attachment.url);
  return { url: attachment.url, name: attachment.name, type: mediaKindFor(extension) };
}
