import {
  describeRule,
  pickEarningRule,
  roundByPolicy,
  type PartialMonthMethod,
  type PartialMonthRule,
  type ProbationEarlyExitTreatment,
  type RoundingMethod,
} from '../policies/leave-prorate-rules.js';

export const AL_CARRY_FORWARD_CAP = 6;
export const AL_TIME_ZONE = 'Asia/Phnom_Penh';

export type DateLike = string | Date | null | undefined;
type OptionalDateLike = string | Date | null;

interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

const DAY_MS = 86_400_000;

function calendarFromDate(value: Date): CalendarDate | null {
  if (Number.isNaN(value.getTime())) return null;
  return { year: value.getUTCFullYear(), month: value.getUTCMonth() + 1, day: value.getUTCDate() };
}

function parseCalendarDate(year: number, month: number, day: number): CalendarDate | null {
  const validMonth = month >= 1 && month <= 12;
  const validDay = day >= 1 && day <= daysInMonth(year, month);
  if (!validMonth || !validDay) return null;
  return { year, month, day };
}

function parseDateText(value: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  return parseCalendarDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

function parseDateOnly(value: DateLike): CalendarDate | null {
  if (!value) return null;
  if (value instanceof Date) return calendarFromDate(value);
  return parseDateText(value.trim());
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
  eligible_entitlement_contract_types?: string[];
  prorate_template?: 'actual_shift' | 'actual_calendar' | 'manual';
  prorate_manual_days?: number;
  actual_working_day_mode?: 'actual_shift' | 'actual_calendar';
  working_week?: number[];
  monthly_prorate_from_day?: number;
  monthly_prorate_to_day?: number;
  monthly_prorate_earning?: 'monthly_entitle' | 'use_actual' | 'use_manual';
  monthly_entitlement_days?: number;
  partial_month_method?: PartialMonthMethod;
  partial_month_rules?: PartialMonthRule[];
  rounding_precision?: number;
  rounding_method?: RoundingMethod;
  retroactive_probation_accrual?: boolean;
  probation_early_exit?: ProbationEarlyExitTreatment;
}

export interface SeniorityPolicy {
  seniority_enabled?: boolean;
  seniority_every_years?: number;
  seniority_extra_days?: number;
}

const MONDAY_TO_FRIDAY = [0, 1, 1, 1, 1, 1, 0];

function resolveWorkingWeek(policy?: AnnualLeaveAccrualPolicy): number[] {
  const week = policy?.working_week;
  if (!Array.isArray(week) || week.length !== 7 || !week.some((day) => day > 0)) return MONDAY_TO_FRIDAY;
  return week.map((day) => (Number.isFinite(day) ? Math.min(1, Math.max(0, day)) : 0));
}

function countWorkingDays(from: string, to: string, policy?: AnnualLeaveAccrualPolicy): number {
  const start = parseDateOnly(from);
  const end = parseDateOnly(to);
  if (!start || !end) return 0;
  const week = resolveWorkingWeek(policy);
  let total = 0;
  for (let time = utcDate(start); time <= utcDate(end); time += DAY_MS) {
    total += week[new Date(time).getUTCDay()];
  }
  return total;
}

function roundForPolicy(value: number, policy?: AnnualLeaveAccrualPolicy): number {
  return roundByPolicy(value, policy?.rounding_precision ?? 1, policy?.rounding_method ?? 'nearest');
}

export type ExplanationValues = Record<string, string | number>;

export interface Explanation {
  explanation: string;
  explanationKey: string;
  explanationValues: ExplanationValues;
}

export interface PartialMonthEarning extends Explanation {
  days: number;
}

function explain(key: string, values: ExplanationValues = {}): Explanation {
  const explanation = key.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name] ?? ""));
  return { explanation, explanationKey: key, explanationValues: values };
}

export function earnPartialMonth(
  daysWorked: number,
  monthDays: number,
  monthlyRate: number,
  policy?: AnnualLeaveAccrualPolicy,
): PartialMonthEarning {
  const method = policy?.partial_month_method ?? 'proportional';
  if (daysWorked <= 0) return { days: 0, ...explain('No days worked this month') };
  if (method === 'full_month') {
    return { days: roundForPolicy(monthlyRate, policy), ...explain('{{days}} days worked, full month earned', { days: daysWorked }) };
  }
  if (method === 'none') return { days: 0, ...explain('{{days}} days worked, partial months earn nothing', { days: daysWorked }) };
  if (method === 'earning_rules') return earnFromRules(daysWorked, policy);
  return earnProportional(daysWorked, monthDays, monthlyRate, policy);
}

function earnFromRules(daysWorked: number, policy?: AnnualLeaveAccrualPolicy): PartialMonthEarning {
  const rule = pickEarningRule(policy?.partial_month_rules ?? [], daysWorked);
  if (!rule) return { days: 0, ...explain('{{days}} days worked, no rule matches', { days: daysWorked }) };
  return {
    days: roundForPolicy(rule.earning, policy),
    ...explain('{{days}} days worked, matching rule earns {{earning}}', { days: daysWorked, earning: rule.earning, rule: describeRule(rule) }),
  };
}

function prorateDivisor(monthDays: number, policy?: AnnualLeaveAccrualPolicy): number {
  if (policy?.prorate_template !== 'manual') return monthDays;
  return Math.max(1, policy.prorate_manual_days ?? 26);
}

function earnProportional(
  daysWorked: number,
  monthDays: number,
  monthlyRate: number,
  policy?: AnnualLeaveAccrualPolicy,
): PartialMonthEarning {
  const divisor = prorateDivisor(monthDays, policy);
  if (divisor <= 0) return { days: 0, ...explain('No countable days this month') };
  const share = Math.min(monthlyRate, (monthlyRate / divisor) * daysWorked);
  return {
    days: roundForPolicy(share, policy),
    ...explain('{{rate}} × {{days}} ÷ {{divisor}} days', { rate: Math.round(monthlyRate * 100) / 100, days: daysWorked, divisor }),
  };
}

function matchesContractList(normalized: string, list: readonly string[]): boolean {
  return list.some((item) => {
    const target = item.trim().toLowerCase();
    return target.length > 0 && (normalized === target || normalized.includes(target));
  });
}

export function isContractEligibleForAnnualLeave(
  contractType?: string | null,
  excludedContractTypes?: readonly string[],
  eligibleContractTypes?: readonly string[],
): boolean {
  if (!contractType?.trim()) return false;
  const normalized = contractType.trim().toLowerCase();
  if (eligibleContractTypes?.length && !matchesContractList(normalized, eligibleContractTypes)) return false;
  if (excludedContractTypes?.length && matchesContractList(normalized, excludedContractTypes)) return false;
  return true;
}

export type AccrualStatus =
  | 'ineligible'
  | 'not_started'
  | 'pending_probation'
  | 'credited'
  | 'forfeited'
  | 'manual_review';

export interface AccrualMonth {
  month: number;
  days: number;
  isProratedMonth: boolean;
  eligibleDays: number;
  explanation: string;
  explanationKey: string;
  explanationValues: ExplanationValues;
}

export interface AnnualLeaveAccrual {
  eligible: boolean;
  confirmed: boolean;
  days: number;
  months: AccrualMonth[];
  pendingDays: number;
  pendingMonths: AccrualMonth[];
  status: AccrualStatus;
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

interface MonthBounds {
  totalMonthDays: number;
  monthStart: string;
  monthEnd: string;
}

function monthBounds(year: number, month: number, policy?: AnnualLeaveAccrualPolicy): MonthBounds {
  const totalMonthDays = daysInMonth(year, month);
  const fromDay = Math.max(1, Math.min(totalMonthDays, policy?.monthly_prorate_from_day ?? 1));
  const toDay = Math.max(fromDay, Math.min(totalMonthDays, policy?.monthly_prorate_to_day ?? 31));
  const monthText = String(month).padStart(2, '0');
  return {
    totalMonthDays,
    monthStart: `${year}-${monthText}-${String(fromDay).padStart(2, '0')}`,
    monthEnd: `${year}-${monthText}-${String(toDay).padStart(2, '0')}`,
  };
}

function laterDate(left: string, right: string): string {
  return left > right ? left : right;
}

function earlierDate(left: string, right: string): string {
  return left < right ? left : right;
}

function countEligibleDays(from: string, to: string, policy?: AnnualLeaveAccrualPolicy): number {
  if (policy?.actual_working_day_mode === 'actual_shift') return countWorkingDays(from, to, policy);
  return daysBetween(from, to) + 1;
}

function countableMonthDays(monthStart: string, monthEnd: string, totalMonthDays: number, policy?: AnnualLeaveAccrualPolicy): number {
  if (policy?.prorate_template === 'actual_shift') return countWorkingDays(monthStart, monthEnd, policy);
  return totalMonthDays;
}

function shouldProrateMonth(
  isJoinMonth: boolean,
  isExitMonth: boolean,
  startsLate: boolean,
  endsEarly: boolean,
  policy?: AnnualLeaveAccrualPolicy,
): boolean {
  const touchesBoundary = isJoinMonth || isExitMonth;
  const partial = startsLate || endsEarly;
  return touchesBoundary && partial && policy?.allow_prorate !== false;
}

function monthlyAccrualEntry(year: number, month: number, context: AccrualContext): AccrualMonth | null {
  const { join, joinDate, exitDate, exitCalendar, cutoff, policy } = context;
  const { totalMonthDays, monthStart, monthEnd } = monthBounds(year, month, policy);

  const isJoinMonth = join.year === year && join.month === month;
  const isExitMonth = exitCalendar?.year === year && exitCalendar.month === month;
  const effectiveStart = isJoinMonth ? laterDate(monthStart, joinDate) : monthStart;
  const effectiveEnd = isExitMonth ? earlierDate(monthEnd, exitDate!) : monthEnd;
  if (effectiveEnd > cutoff || effectiveEnd < effectiveStart) return null;

  const daysWorked = countEligibleDays(effectiveStart, effectiveEnd, policy);
  const monthlyRate = policy?.monthly_entitlement_days ?? 0;
  const prorated = shouldProrateMonth(isJoinMonth, isExitMonth, effectiveStart > monthStart, effectiveEnd < monthEnd, policy);
  if (!prorated) {
    return {
      month,
      days: roundForPolicy(monthlyRate, policy),
      isProratedMonth: false,
      eligibleDays: daysWorked,
      ...explain('Full month'),
    };
  }
  const monthDays = countableMonthDays(monthStart, monthEnd, totalMonthDays, policy);
  const earning = earnPartialMonth(daysWorked, monthDays, monthlyRate, policy);
  return {
    month,
    days: earning.days,
    isProratedMonth: true,
    eligibleDays: daysWorked,
    explanation: earning.explanation,
    explanationKey: earning.explanationKey,
    explanationValues: earning.explanationValues,
  };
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

function sumMonths(months: AccrualMonth[], policy?: AnnualLeaveAccrualPolicy): number {
  return roundForPolicy(months.reduce((sum, entry) => sum + entry.days, 0), policy);
}

function emptyAccrual(eligible: boolean, status: AccrualStatus, confirmed = false): AnnualLeaveAccrual {
  return { eligible, confirmed, days: 0, months: [], pendingDays: 0, pendingMonths: [], status };
}

function monthsFrom(input: AnnualLeaveAccrualInput, accrualStart: string, cutoff: string, exitDate: string | null): AccrualMonth[] {
  const start = parseDateOnly(accrualStart)!;
  if (start.year > input.year) return [];
  const exitCalendar = exitDate ? parseDateOnly(exitDate) : null;
  const startMonth = start.year === input.year ? start.month : 1;
  const endMonth = exitCalendar?.year === input.year ? exitCalendar.month : 12;
  return accrualMonthsInRange(input.year, startMonth, endMonth, {
    join: start,
    joinDate: accrualStart,
    exitDate,
    exitCalendar,
    cutoff,
    policy: input.policy,
  });
}

function accrualStartDate(joinDate: string, confirmedAt: string, policy?: AnnualLeaveAccrualPolicy): string {
  const retroactive = policy?.retroactive_probation_accrual !== false;
  if (retroactive || confirmedAt < joinDate) return joinDate;
  return confirmedAt;
}

function creditedAccrual(
  input: AnnualLeaveAccrualInput,
  accrualStart: string,
  cutoff: string,
  exitDate: string | null,
): AnnualLeaveAccrual {
  const months = monthsFrom(input, accrualStart, cutoff, exitDate);
  return {
    eligible: true,
    confirmed: true,
    days: sumMonths(months, input.policy),
    months,
    pendingDays: 0,
    pendingMonths: [],
    status: 'credited',
  };
}

function exitTreatmentStatus(treatment: ProbationEarlyExitTreatment): AccrualStatus {
  return treatment === 'manual' ? 'manual_review' : 'forfeited';
}

function pendingAccrual(input: AnnualLeaveAccrualInput, joinDate: string, cutoff: string, exitDate: string | null): AnnualLeaveAccrual {
  const retroactive = input.policy?.retroactive_probation_accrual !== false;
  const pendingMonths = retroactive ? monthsFrom(input, joinDate, cutoff, exitDate) : [];
  const pendingDays = sumMonths(pendingMonths, input.policy);
  const exitedBeforeConfirmation = exitDate !== null && exitDate <= cutoff;
  if (!exitedBeforeConfirmation) {
    return { eligible: true, confirmed: false, days: 0, months: [], pendingDays, pendingMonths, status: 'pending_probation' };
  }

  const treatment = input.policy?.probation_early_exit ?? 'forfeit';
  if (treatment === 'credit') {
    return { eligible: true, confirmed: false, days: pendingDays, months: pendingMonths, pendingDays: 0, pendingMonths: [], status: 'credited' };
  }
  return {
    eligible: true,
    confirmed: false,
    days: 0,
    months: [],
    pendingDays,
    pendingMonths,
    status: exitTreatmentStatus(treatment),
  };
}

export function calculateAnnualLeaveAccrual(input: AnnualLeaveAccrualInput): AnnualLeaveAccrual {
  const eligible = isContractEligibleForAnnualLeave(
    input.contractType,
    input.policy?.excluded_entitlement_contract_types,
    input.policy?.eligible_entitlement_contract_types,
  );
  if (!eligible) return emptyAccrual(false, 'ineligible');

  const join = parseDateOnly(input.joinDate);
  if (!join || join.year > input.year) return emptyAccrual(true, 'not_started');

  const asOf = toDateOnly(input.asOf) ?? todayInLeaveTimeZone();
  const yearStart = `${input.year}-01-01`;
  const yearEnd = `${input.year}-12-31`;
  const cutoff = asOf < yearEnd ? asOf : yearEnd;
  if (cutoff < yearStart) return emptyAccrual(true, 'not_started');

  const joinDate = toDateOnly(input.joinDate)!;
  const exitDate = toDateOnly(input.exitDate);
  const confirmedAt = toDateOnly(input.confirmedAt);
  const confirmed = confirmedAt !== null && confirmedAt <= asOf;

  if (exitDate && exitDate < yearStart) return emptyAccrual(true, confirmed ? 'credited' : 'forfeited', confirmed);
  if (confirmed) return creditedAccrual(input, accrualStartDate(joinDate, confirmedAt!, input.policy), cutoff, exitDate);
  return pendingAccrual(input, joinDate, cutoff, exitDate);
}

function beforeAnniversary(at: CalendarDate, join: CalendarDate): boolean {
  if (at.month < join.month) return true;
  return at.month === join.month && at.day < join.day;
}

export function completedServiceYears(joinDate: DateLike, asOf: DateLike): number {
  const join = parseDateOnly(joinDate);
  const at = parseDateOnly(asOf);
  if (!join || !at) return 0;
  const years = at.year - join.year - (beforeAnniversary(at, join) ? 1 : 0);
  return Math.max(0, years);
}

export function calculateSeniorityDays(joinDate: DateLike, asOf: DateLike, policy?: SeniorityPolicy): number {
  if (!policy?.seniority_enabled) return 0;
  const every = Math.max(1, Math.round(policy.seniority_every_years ?? 3));
  const extra = Math.max(0, policy.seniority_extra_days ?? 0);
  return roundDays(Math.floor(completedServiceYears(joinDate, asOf) / every) * extra);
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
