import { toDateOnly, type DateLike } from './annual-leave-carry-forward.js';

type RolloverDate = Exclude<DateLike, undefined>;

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
  confirmedAt?: RolloverDate;
  deletedAt?: RolloverDate;
  lastWorkingDay?: RolloverDate;
}

function yearEndOf(year: number) {
  return `${year}-12-31`;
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

export function carryForwardSkipReason(facts: YearEndEmployeeFacts, year: number): CarryForwardSkipReason | null {
  if (isDeleted(facts)) return 'deleted';
  if (!isAccruingStatus(facts)) return 'not-active';
  if (hasExitedOnOrBeforeYearEnd(facts, year)) return 'exited-on-or-before-year-end';
  if (isOnProbationAtYearEnd(facts, year)) return 'still-on-probation';
  return null;
}
