export const AL_MONTHLY_DAYS = 1.5;
export const AL_CARRY_FORWARD_CAP = 6;
export const AL_TIME_ZONE = 'Asia/Phnom_Penh';
export const AL_EXCLUDED_CONTRACT_TYPES = ['intern', 'trainee'] as const;

export type DateLike = string | Date | null | undefined;
type OptionalDateLike = string | Date | null;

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

export function toDateOnly(value: DateLike): string | null {
  const parsed = parseDateOnly(value);
  if (!parsed) return null;
  return `${parsed.year}-${String(parsed.month).padStart(2, '0')}-${String(parsed.day).padStart(2, '0')}`;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((utcDate({ ...parseDateOnly(to)! }) - utcDate({ ...parseDateOnly(from)! })) / DAY_MS);
}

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

export function currentLeaveYear(now: Date = new Date(), timeZone: string = AL_TIME_ZONE): number {
  return Number(todayInLeaveTimeZone(now, timeZone).slice(0, 4));
}

export function roundDays(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export interface AnnualLeaveAccrualPolicy {
  allow_prorate?: boolean;
  excluded_entitlement_contract_types?: string[];
  prorate_template?: 'actual_shift' | 'actual_calendar' | 'manual';
  prorate_manual_days?: number;
  actual_working_day_mode?: 'actual_shift' | 'actual_calendar';
  monthly_prorate_from_day?: number;
  monthly_prorate_to_day?: number;
  monthly_prorate_earning?: 'monthly_entitle' | 'use_actual' | 'use_manual';
  monthly_entitlement_days?: number;
}

function countWorkingDays(from: string, to: string): number {
  const start = parseDateOnly(from);
  const end = parseDateOnly(to);
  if (!start || !end) return 0;
  let total = 0;
  for (let time = utcDate(start); time <= utcDate(end); time += DAY_MS) {
    const weekday = new Date(time).getUTCDay();
    if (weekday !== 0 && weekday !== 6) total += 1;
  }
  return total;
}

export function proratedMonthDays(daysWorked: number): number {
  if (daysWorked < 15) return 0;
  if (daysWorked <= 20) return 1;
  return AL_MONTHLY_DAYS;
}

export function proratedMonthByPolicy(
  daysWorked: number,
  monthDays: number,
  monthlyRate: number,
  policy?: AnnualLeaveAccrualPolicy,
): number {
  if (policy?.allow_prorate === false) return roundDays(monthlyRate);
  const divisor =
    policy?.prorate_template === 'manual'
      ? Math.max(1, policy.prorate_manual_days ?? 26)
      : monthDays;
  if (divisor <= 0 || daysWorked <= 0) return 0;
  return roundDays((monthlyRate / divisor) * daysWorked);
}

export function isContractEligibleForAnnualLeave(
  contractType?: string | null,
  excludedContractTypes?: string[],
): boolean {
  if (!contractType?.trim()) return false;
  const normalized = contractType.trim().toLowerCase();
  if (excludedContractTypes !== undefined) {
    return !excludedContractTypes.some((excluded) => {
      const target = excluded.trim().toLowerCase();
      return target.length > 0 && (normalized === target || normalized.includes(target));
    });
  }
  return !AL_EXCLUDED_CONTRACT_TYPES.some((excluded) => normalized.includes(excluded));
}

export interface AccrualMonth {
  month: number;
  days: number;
  isProratedMonth: boolean;
}

export interface AnnualLeaveAccrual {
  eligible: boolean;
  confirmed: boolean;
  days: number;
  months: AccrualMonth[];
}

export interface AnnualLeaveAccrualInput {
  year: number;
  joinDate: DateLike;
  exitDate?: OptionalDateLike;
  contractType?: string | null;
  confirmedAt?: OptionalDateLike;
  asOf?: OptionalDateLike;
  policy?: AnnualLeaveAccrualPolicy;
}

interface AccrualContext {
  join: CalendarDate;
  joinDate: string;
  exitDate: string | null;
  exitCalendar: CalendarDate | null;
  cutoff: string;
  policy?: AnnualLeaveAccrualPolicy;
}

function monthlyAccrualEntry(year: number, month: number, context: AccrualContext): AccrualMonth | null {
  const { join, joinDate, exitDate, exitCalendar, cutoff, policy } = context;
  const totalMonthDays = daysInMonth(year, month);
  const fromDay = Math.max(1, Math.min(totalMonthDays, policy?.monthly_prorate_from_day ?? 1));
  const toDay = Math.max(fromDay, Math.min(totalMonthDays, policy?.monthly_prorate_to_day ?? 31));
  const monthStart = `${year}-${String(month).padStart(2, '0')}-${String(fromDay).padStart(2, '0')}`;
  const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(toDay).padStart(2, '0')}`;

  const isJoinMonth = join.year === year && join.month === month;
  const isExitMonth = exitCalendar?.year === year && exitCalendar.month === month;
  const effectiveStart = isJoinMonth && joinDate > monthStart ? joinDate : monthStart;
  const effectiveEnd = isExitMonth && exitDate! < monthEnd ? exitDate! : monthEnd;

  const monthStillOpen = effectiveEnd > cutoff;
  if (monthStillOpen) return null;
  if (effectiveEnd < effectiveStart) return null;

  const calendarDaysWorked = daysBetween(effectiveStart, effectiveEnd) + 1;
  const daysWorked =
    policy?.actual_working_day_mode === 'actual_shift'
      ? countWorkingDays(effectiveStart, effectiveEnd)
      : calendarDaysWorked;
  const monthDays =
    policy?.prorate_template === 'actual_shift'
      ? countWorkingDays(monthStart, monthEnd)
      : totalMonthDays;
  const monthlyRate = policy?.monthly_entitlement_days ?? AL_MONTHLY_DAYS;
  const isProratedMonth = (isJoinMonth || isExitMonth) && policy?.allow_prorate !== false;
  const days = isProratedMonth
    ? (policy
      ? proratedMonthByPolicy(daysWorked, monthDays, monthlyRate, policy)
      : proratedMonthDays(calendarDaysWorked))
    : roundDays(monthlyRate);
  return { month, days, isProratedMonth };
}

function accrualMonthsInRange(year: number, startMonth: number, endMonth: number, context: AccrualContext): AccrualMonth[] {
  const months: AccrualMonth[] = [];
  for (let month = startMonth; month <= endMonth; month += 1) {
    const entry = monthlyAccrualEntry(year, month, context);
    if (!entry) break;
    months.push(entry);
  }
  return months;
}

export function calculateAnnualLeaveAccrual(input: AnnualLeaveAccrualInput): AnnualLeaveAccrual {
  const eligible = isContractEligibleForAnnualLeave(
    input.contractType,
    input.policy?.excluded_entitlement_contract_types,
  );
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
  const endMonth = exitCalendar?.year === input.year ? exitCalendar.month : 12;

  const months = accrualMonthsInRange(input.year, startMonth, endMonth, {
    join,
    joinDate,
    exitDate,
    exitCalendar,
    cutoff,
    policy: input.policy,
  });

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
  canCarryForward: boolean;
  maxCarryOver?: number;
  minBalance?: number;
}

export interface CarryForwardResult {
  yearEndBalance: number;
  carried: number;
  forfeited: number;
}

export function calculateCarryForward({
  carriedIn,
  accrued,
  used,
  canCarryForward,
  maxCarryOver = AL_CARRY_FORWARD_CAP,
  minBalance = 0,
}: CarryForwardInput): CarryForwardResult {
  const yearEndBalance = roundDays((Number.isFinite(carriedIn) ? carriedIn : 0) + (Number.isFinite(accrued) ? accrued : 0) - (Number.isFinite(used) ? used : 0));
  if (!canCarryForward || yearEndBalance < minBalance) {
    return { yearEndBalance, carried: 0, forfeited: roundDays(Math.max(0, yearEndBalance)) };
  }
  const cap = Number.isFinite(maxCarryOver) ? Math.max(0, maxCarryOver) : AL_CARRY_FORWARD_CAP;
  const carried = roundDays(Math.min(Math.max(yearEndBalance, 0), cap));
  return { yearEndBalance, carried, forfeited: roundDays(Math.max(0, yearEndBalance - carried)) };
}

export interface LeaveDaysSpan {
  start_date: DateLike;
  end_date: DateLike;
  days: number;
}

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
