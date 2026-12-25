import {
  daysBetween,
  earnedAnnualLeaveInYear,
  isContractEligibleForAnnualLeave,
  roundDays,
  toDateOnly,
  type AnnualLeaveDate,
  type AnnualLeavePeriod,
} from '../policies/annual-leave-accrual.js';
import type { ProbationEarlyExitTreatment } from '../policies/leave-prorate-rules.js';

export { roundDays, toDateOnly };

export const AL_CARRY_FORWARD_CAP = 6;
export const AL_TIME_ZONE = 'Asia/Phnom_Penh';

export type DateLike = AnnualLeaveDate;
type OptionalDateLike = string | Date | null;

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

export interface AnnualLeaveAccrualPolicy {
  excluded_entitlement_contract_types?: string[];
  eligible_entitlement_contract_types?: string[];
  monthly_entitlement_days?: number;
  retroactive_probation_accrual?: boolean;
  probation_early_exit?: ProbationEarlyExitTreatment;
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
  from: string;
  to: string;
  days: number;
  isProratedMonth: boolean;
  eligibleDays: number;
  explanation: string;
  explanationKey: string;
  explanationValues: Record<string, string | number>;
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

const COMPLETED_MONTH = 'Completed service month';
const COMPLETED_MONTH_AFTER_YEAR_END = 'Completed service month, {{counted}} already counted at the last year end';
const REMAINING_DAYS = '{{days}} calendar days after the last completed month';
const REMAINING_DAYS_AFTER_YEAR_END = '{{days}} calendar days after the last completed month, {{counted}} already counted at the last year end';

function explanationKey(period: AnnualLeavePeriod): string {
  if (period.completed) return period.alreadyCounted > 0 ? COMPLETED_MONTH_AFTER_YEAR_END : COMPLETED_MONTH;
  return period.alreadyCounted > 0 ? REMAINING_DAYS_AFTER_YEAR_END : REMAINING_DAYS;
}

function toAccrualMonth(period: AnnualLeavePeriod): AccrualMonth {
  const key = explanationKey(period);
  const values: Record<string, string | number> = { days: period.calendarDays, counted: period.alreadyCounted };
  return {
    month: Number(period.to.slice(5, 7)),
    from: period.from,
    to: period.to,
    days: period.days,
    isProratedMonth: !period.completed,
    eligibleDays: period.calendarDays,
    explanation: key.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name] ?? '')),
    explanationKey: key,
    explanationValues: values,
  };
}

function sumMonths(months: AccrualMonth[]): number {
  return roundDays(months.reduce((sum, entry) => sum + entry.days, 0));
}

function emptyAccrual(eligible: boolean, status: AccrualStatus, confirmed = false): AnnualLeaveAccrual {
  return { eligible, confirmed, days: 0, months: [], pendingDays: 0, pendingMonths: [], status };
}

function monthsFrom(input: AnnualLeaveAccrualInput, accrualStart: string, asOf: string): AccrualMonth[] {
  return earnedAnnualLeaveInYear({
    year: input.year,
    joinDate: accrualStart,
    asOf,
    exitDate: input.exitDate,
    daysPerMonth: input.policy?.monthly_entitlement_days,
  }).periods.map(toAccrualMonth);
}

function accrualStartDate(joinDate: string, confirmedAt: string, policy?: AnnualLeaveAccrualPolicy): string {
  const retroactive = policy?.retroactive_probation_accrual !== false;
  if (retroactive || confirmedAt < joinDate) return joinDate;
  return confirmedAt;
}

function creditedAccrual(input: AnnualLeaveAccrualInput, accrualStart: string, asOf: string): AnnualLeaveAccrual {
  const months = monthsFrom(input, accrualStart, asOf);
  return {
    eligible: true,
    confirmed: true,
    days: sumMonths(months),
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
  const pendingMonths = retroactive ? monthsFrom(input, joinDate, cutoff) : [];
  const pendingDays = sumMonths(pendingMonths);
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

  const joinDate = toDateOnly(input.joinDate);
  if (!joinDate || Number(joinDate.slice(0, 4)) > input.year) return emptyAccrual(true, 'not_started');

  const asOf = toDateOnly(input.asOf) ?? todayInLeaveTimeZone();
  const yearStart = `${input.year}-01-01`;
  const yearEnd = `${input.year}-12-31`;
  const cutoff = asOf < yearEnd ? asOf : yearEnd;
  if (cutoff < yearStart) return emptyAccrual(true, 'not_started');

  const exitDate = toDateOnly(input.exitDate);
  const confirmedAt = toDateOnly(input.confirmedAt);
  const confirmed = confirmedAt !== null && confirmedAt <= asOf;

  if (exitDate && exitDate < yearStart) return emptyAccrual(true, confirmed ? 'credited' : 'forfeited', confirmed);
  if (confirmed) return creditedAccrual(input, accrualStartDate(joinDate, confirmedAt!, input.policy), cutoff);
  return pendingAccrual(input, joinDate, cutoff, exitDate);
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
