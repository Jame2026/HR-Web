import {
  calculateAnnualLeaveAccrual,
  calculateCarryForward,
  roundDays,
  toDateOnly,
  type DateLike,
} from './annual-leave-carry-forward.js';

export const AL_PROBATION_STATUS = 'probation';
export const AL_ACCRUING_EMPLOYEE_STATUSES = ['active'] as const;

export type CarryForwardSkipReason =
  | 'deleted'
  | 'not-active'
  | 'contract-ineligible'
  | 'still-on-probation'
  | 'exited-on-or-before-year-end';

export interface YearEndEmployeeFacts {
  contractType?: string | null;
  hiringStatus?: string | null;
  employeeStatus?: string | null;
  confirmedAt?: DateLike;
  deletedAt?: DateLike;
  lastWorkingDay?: DateLike;
}

function yearEndOf(year: number) {
  return `${year}-12-31`;
}

/** Back-fill accrues the confirmation month in full, so cut off at that month's last day. */
function endOfMonthOf(value: DateLike): string | null {
  const parsed = toDateOnly(value);
  if (!parsed) return null;
  const [year, month] = parsed.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

function isDeleted(facts: YearEndEmployeeFacts) {
  return toDateOnly(facts.deletedAt) !== null;
}

function isAccruingStatus(facts: YearEndEmployeeFacts) {
  const status = (facts.employeeStatus ?? '').trim().toLowerCase();
  return (AL_ACCRUING_EMPLOYEE_STATUSES as readonly string[]).includes(status);
}

function isOnProbationAtYearEnd(facts: YearEndEmployeeFacts, year: number) {
  if ((facts.hiringStatus ?? '').trim().toLowerCase() === AL_PROBATION_STATUS) return true;
  const confirmed = toDateOnly(facts.confirmedAt);
  return confirmed === null || confirmed > yearEndOf(year);
}

function hasExitedOnOrBeforeYearEnd(facts: YearEndEmployeeFacts, year: number) {
  const lastWorkingDay = toDateOnly(facts.lastWorkingDay);
  return lastWorkingDay !== null && lastWorkingDay <= yearEndOf(year);
}

/**
 * The single gate the rollover consults. Returns the first rule that disqualifies the
 * employee from carrying days at this year end, or null when they may carry up to the cap.
 */
export function carryForwardSkipReason(facts: YearEndEmployeeFacts, year: number): CarryForwardSkipReason | null {
  if (isDeleted(facts)) return 'deleted';
  if (!isAccruingStatus(facts)) return 'not-active';
  if (hasExitedOnOrBeforeYearEnd(facts, year)) return 'exited-on-or-before-year-end';
  if (isOnProbationAtYearEnd(facts, year)) return 'still-on-probation';
  return null;
}

export interface ProbationBackfillInput {
  fromYear: number;
  toYear: number;
  joinDate: DateLike;
  confirmedAt: DateLike;
  contractType?: string | null;
  previousYearUsed: number;
}

export interface ProbationBackfillSplit {
  previousYearAccrued: number;
  currentYearAccrued: number;
  carriedIntoCurrentYear: number;
  forfeitedPreviousYear: number;
}

/**
 * Probation back-fill spans two leave years. Months belonging to the previous year are capped
 * exactly like a year-end carry (6 days); only the current year's months accrue normally.
 */
export function splitProbationBackfill(input: ProbationBackfillInput): ProbationBackfillSplit {
  // The previous year finished before confirmation happened, so the accrual must be
  // evaluated as though probation had already passed on the joining date.
  const previousYearAccrued = calculateAnnualLeaveAccrual({
    year: input.fromYear,
    joinDate: input.joinDate,
    contractType: input.contractType,
    confirmedAt: input.joinDate,
    asOf: yearEndOf(input.fromYear),
  }).days;

  const currentYearAccrued = calculateAnnualLeaveAccrual({
    year: input.toYear,
    joinDate: input.joinDate,
    contractType: input.contractType,
    confirmedAt: input.joinDate,
    asOf: endOfMonthOf(input.confirmedAt),
  }).days;

  const previousYearCarry = calculateCarryForward({
    carriedIn: 0,
    accrued: previousYearAccrued,
    used: input.previousYearUsed,
    canCarryForward: true,
  });

  return {
    previousYearAccrued: roundDays(previousYearAccrued),
    currentYearAccrued: roundDays(currentYearAccrued),
    carriedIntoCurrentYear: previousYearCarry.carried,
    forfeitedPreviousYear: previousYearCarry.forfeited,
  };
}
