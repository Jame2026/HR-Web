/**
 * Annual leave accrual and year-end carry-forward (pure, no I/O).
 *
 * Policy (do not change the brackets without an HR decision):
 *   - 1.5 days per month, counted from the joining date.
 *   - Joining / exit months are prorated by days worked in that month:
 *       >= 21 days -> 1.5, 15-20 -> 1.0, < 15 -> 0.
 *   - Probation accrues nothing until confirmation; the back-filled months are
 *     produced by the same month loop (see `calculateAnnualLeaveAccrual`).
 *   - At year end: year_end = carried_in + accrued - used, then
 *       carried_out = min(max(year_end, 0), 6) and forfeited = year_end - carried_out.
 *
 * All day values are in 0.5 steps and rounded to one decimal so NUMERIC(5,1) and
 * repeated arithmetic never drift.
 *
 * The year boundary is Asia/Phnom_Penh (UTC+7), not UTC. DATE columns arrive from
 * `pg`/Prisma as JS Dates at UTC midnight, so calendar work is done on UTC
 * components and on `YYYY-MM-DD` strings, never on local time.
 */

export const AL_MONTHLY_DAYS = 1.5;
export const AL_CARRY_FORWARD_CAP = 6;
export const AL_TIME_ZONE = 'Asia/Phnom_Penh';
export const AL_EXCLUDED_CONTRACT_TYPES = ['intern', 'trainee'] as const;

export type DateLike = string | Date | null | undefined;

interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

const DAY_MS = 86_400_000;

function parseDateOnly(value: DateLike): CalendarDate | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return { year: value.getUTCFullYear(), month: value.getUTCMonth() + 1, day: value.getUTCDate() };
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function utcDate({ year, month, day }: CalendarDate) {
  return Date.UTC(year, month - 1, day);
}

/** `YYYY-MM-DD` for a value, or null when it is not a usable date. */
export function toDateOnly(value: DateLike): string | null {
  const parsed = parseDateOnly(value);
  if (!parsed) return null;
  return `${parsed.year}-${String(parsed.month).padStart(2, '0')}-${String(parsed.day).padStart(2, '0')}`;
}

/** Whole days from `from` to `to` (inclusive of both ends is the caller's job). */
export function daysBetween(from: string, to: string): number {
  return Math.round((utcDate({ ...parseDateOnly(to)! }) - utcDate({ ...parseDateOnly(from)! })) / DAY_MS);
}

export function yearOfDate(value: DateLike): number | null {
  return parseDateOnly(value)?.year ?? null;
}

/** Today's calendar date in the leave time zone (UTC+7), as `YYYY-MM-DD`. */
export function todayInLeaveTimeZone(now: Date = new Date(), timeZone: string = AL_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

/** Current leave year in Asia/Phnom_Penh. On 1 Jan at 00:30 UTC+7 this is the new year. */
export function currentLeaveYear(now: Date = new Date(), timeZone: string = AL_TIME_ZONE): number {
  return Number(todayInLeaveTimeZone(now, timeZone).slice(0, 4));
}

export function roundDays(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** 15-20 days worked = 1 day, 21+ = 1.5 days, fewer than 15 = nothing. */
export function proratedMonthDays(daysWorked: number): number {
  if (daysWorked < 15) return 0;
  if (daysWorked <= 20) return 1;
  return AL_MONTHLY_DAYS;
}

/** Internship/trainee contracts never receive annual leave. */
export function isContractEligibleForAnnualLeave(contractType?: string | null): boolean {
  if (!contractType || !contractType.trim()) return false;
  const normalized = contractType.trim().toLowerCase();
  return !AL_EXCLUDED_CONTRACT_TYPES.some((excluded) => normalized.includes(excluded));
}

export interface AccrualMonth {
  month: number;
  days: number;
  /** True for the joining or exit month, where the bracket applies. */
  prorated: boolean;
}

export interface AnnualLeaveAccrual {
  /** Contract allows annual leave. */
  eligible: boolean;
  /** Probation has been passed by the accrual cut-off date. */
  confirmed: boolean;
  days: number;
  months: AccrualMonth[];
}

export interface AnnualLeaveAccrualInput {
  year: number;
  joinDate: DateLike;
  exitDate?: DateLike;
  contractType?: string | null;
  /** Date probation was passed. NULL/undefined means still on probation. */
  confirmedAt?: DateLike;
  /** Cut-off date; defaults to today in Asia/Phnom_Penh. Past years cap at 31 Dec. */
  asOf?: DateLike;
}

/**
 * Month-by-month accrual for one calendar year.
 *
 * Probation is a gate, not a different formula: while unconfirmed the result is
 * zero, and after confirmation the whole period from the joining month is
 * produced (that is the "back-fill"). The caller decides how much of a previous
 * year's back-fill may be carried (the 6-day cap).
 *
 * An in-progress month accrues nothing until it ends, except an exit month,
 * which accrues as soon as the exit date has passed.
 */
export function calculateAnnualLeaveAccrual(input: AnnualLeaveAccrualInput): AnnualLeaveAccrual {
  const eligible = isContractEligibleForAnnualLeave(input.contractType);
  if (!eligible) return { eligible: false, confirmed: false, days: 0, months: [] };

  const join = parseDateOnly(input.joinDate);
  if (!join || join.year > input.year) return { eligible: true, confirmed: false, days: 0, months: [] };

  const asOf = toDateOnly(input.asOf) ?? todayInLeaveTimeZone();
  const yearStart = `${input.year}-01-01`;
  const yearEnd = `${input.year}-12-31`;
  const cutoff = asOf < yearEnd ? asOf : yearEnd;
  if (cutoff < yearStart) return { eligible: true, confirmed: false, days: 0, months: [] };

  const confirmedAt = toDateOnly(input.confirmedAt);
  const confirmed = confirmedAt !== null && confirmedAt <= cutoff;
  if (!confirmed) return { eligible: true, confirmed: false, days: 0, months: [] };

  const joinDate = toDateOnly(input.joinDate)!;
  const exitDate = toDateOnly(input.exitDate);
  if (exitDate && exitDate < yearStart) return { eligible: true, confirmed: true, days: 0, months: [] };

  const startMonth = join.year === input.year ? join.month : 1;
  const exitCalendar = exitDate ? parseDateOnly(exitDate) : null;
  const endMonth = exitCalendar && exitCalendar.year === input.year ? exitCalendar.month : 12;

  const months: AccrualMonth[] = [];
  for (let month = startMonth; month <= endMonth; month += 1) {
    const monthStart = `${input.year}-${String(month).padStart(2, '0')}-01`;
    const monthEnd = `${input.year}-${String(month).padStart(2, '0')}-${String(daysInMonth(input.year, month)).padStart(2, '0')}`;

    const isJoinMonth = join.year === input.year && join.month === month;
    const isExitMonth = exitCalendar?.year === input.year && exitCalendar.month === month;
    const effectiveStart = isJoinMonth ? joinDate : monthStart;
    const effectiveEnd = isExitMonth && exitDate! < monthEnd ? exitDate! : monthEnd;

    // A month still running has not accrued yet. An exit month counts once the
    // exit date has passed even though the month itself is unfinished.
    if (effectiveEnd > cutoff) break;
    if (effectiveEnd < effectiveStart) break;

    const daysWorked = daysBetween(effectiveStart, effectiveEnd) + 1;
    const prorated = isJoinMonth || isExitMonth;
    months.push({
      month,
      days: prorated ? proratedMonthDays(daysWorked) : AL_MONTHLY_DAYS,
      prorated,
    });
  }

  return {
    eligible: true,
    confirmed: true,
    days: roundDays(months.reduce((sum, entry) => sum + entry.days, 0)),
    months,
  };
}

export interface CarryForwardInput {
  carriedIn: number;
  accrued: number;
  used: number;
  /** False for interns, exited employees, or anyone who may not carry days. */
  eligible: boolean;
}

export interface CarryForwardResult {
  yearEndBalance: number;
  carried: number;
  forfeited: number;
}

/**
 * Year-end settlement.
 *
 *   year_end = carried_in + accrued - used
 *   carried  = min(max(year_end, 0), 6)
 *   forfeited = year_end - carried
 *
 * Ineligible employees keep the arithmetic truth (`yearEndBalance`) but carry
 * nothing, so every unused day shows as forfeited.
 */
export function calculateCarryForward({ carriedIn, accrued, used, eligible }: CarryForwardInput): CarryForwardResult {
  const yearEndBalance = roundDays((Number.isFinite(carriedIn) ? carriedIn : 0) + (Number.isFinite(accrued) ? accrued : 0) - (Number.isFinite(used) ? used : 0));
  if (!eligible) {
    return { yearEndBalance, carried: 0, forfeited: roundDays(Math.max(0, yearEndBalance)) };
  }
  const carried = roundDays(Math.min(Math.max(yearEndBalance, 0), AL_CARRY_FORWARD_CAP));
  return { yearEndBalance, carried, forfeited: roundDays(Math.max(0, yearEndBalance - carried)) };
}

export interface LeaveDaysSpan {
  start_date: DateLike;
  end_date: DateLike;
  days: number;
}

/**
 * Days of one request that fall inside `year`, splitting a range that crosses
 * 31 December proportionally to the days it actually spans.
 */
export function leaveDaysInsideYear(request: LeaveDaysSpan, year: number): number {
  const startDate = toDateOnly(request.start_date);
  const endDate = toDateOnly(request.end_date);
  const total = Number(request.days);
  if (!startDate || !endDate || !Number.isFinite(total) || total <= 0) return 0;

  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const from = startDate > yearStart ? startDate : yearStart;
  const to = endDate < yearEnd ? endDate : yearEnd;
  if (from > to) return 0;

  const spanDays = daysBetween(startDate, endDate) + 1;
  const insideDays = daysBetween(from, to) + 1;
  if (spanDays <= 0) return 0;
  if (insideDays >= spanDays) return roundDays(total);
  return roundDays((total * insideDays) / spanDays);
}

/** True when a request touches any day of the given year. */
export function touchesYear(request: LeaveDaysSpan, year: number): boolean {
  const startDate = toDateOnly(request.start_date);
  const endDate = toDateOnly(request.end_date);
  if (!startDate || !endDate) return false;
  return startDate <= `${year}-12-31` && endDate >= `${year}-01-01`;
}
