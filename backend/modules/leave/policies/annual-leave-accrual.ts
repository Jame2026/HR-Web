export const AL_DAYS_PER_MONTH = 1.5;
export const AL_DAYS_PER_YEAR = AL_DAYS_PER_MONTH * 12;

export type AnnualLeaveDate = string | Date | null | undefined;

const DAY_MS = 86_400_000;

function lastDayOfMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function toTime(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function formatTime(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

export function toDateOnly(value: AnnualLeaveDate): string | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : formatTime(value.getTime());
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > lastDayOfMonth(year, month - 1)) return null;
  return match[0];
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toTime(to) - toTime(from)) / DAY_MS);
}

export function roundDays(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function addServiceMonths(joinDate: string, months: number): string {
  const [year, month, day] = joinDate.split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = lastDayOfMonth(target.getUTCFullYear(), target.getUTCMonth());
  target.setUTCDate(Math.min(day, lastDay));
  return formatTime(target.getTime());
}

export function completedServiceMonths(joinDate: string, endDate: string): number {
  if (endDate < joinDate) return 0;
  const [joinYear, joinMonth] = joinDate.split('-').map(Number);
  const [endYear, endMonth] = endDate.split('-').map(Number);
  const months = (endYear - joinYear) * 12 + endMonth - joinMonth;
  return addServiceMonths(joinDate, months) <= endDate ? months : months - 1;
}

export function prorateRemainingDays(remainingDays: number, daysPerMonth: number = AL_DAYS_PER_MONTH): number {
  if (remainingDays <= 15) return 0;
  if (remainingDays <= 21) return Math.min(1, daysPerMonth);
  return daysPerMonth;
}

export interface EarnedAnnualLeave {
  completedMonths: number;
  lastCompletedDate: string | null;
  remainingDays: number;
  proratedDays: number;
  days: number;
}

export function calculateEarnedAnnualLeave(
  joinDate: AnnualLeaveDate,
  endDate: AnnualLeaveDate,
  daysPerMonth: number = AL_DAYS_PER_MONTH,
): EarnedAnnualLeave {
  const join = toDateOnly(joinDate);
  const end = toDateOnly(endDate);
  if (!join || !end || end < join) {
    return { completedMonths: 0, lastCompletedDate: null, remainingDays: 0, proratedDays: 0, days: 0 };
  }
  const completedMonths = completedServiceMonths(join, end);
  const lastCompletedDate = addServiceMonths(join, completedMonths);
  const remainingDays = daysBetween(lastCompletedDate, end) + 1;
  const proratedDays = prorateRemainingDays(remainingDays, daysPerMonth);
  return {
    completedMonths,
    lastCompletedDate,
    remainingDays,
    proratedDays,
    days: completedMonths * daysPerMonth + proratedDays,
  };
}

export interface AnnualLeavePeriod {
  from: string;
  to: string;
  calendarDays: number;
  completed: boolean;
  alreadyCounted: number;
  days: number;
}

export interface AnnualLeaveYearInput {
  year: number;
  joinDate: AnnualLeaveDate;
  asOf: AnnualLeaveDate;
  exitDate?: AnnualLeaveDate;
  daysPerMonth?: number;
}

export interface AnnualLeaveYear {
  days: number;
  periods: AnnualLeavePeriod[];
}

export function earnedAnnualLeaveInYear(input: AnnualLeaveYearInput): AnnualLeaveYear {
  const { year, daysPerMonth = AL_DAYS_PER_MONTH } = input;
  const join = toDateOnly(input.joinDate);
  const asOf = toDateOnly(input.asOf);
  const exit = toDateOnly(input.exitDate);
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  if (!join || !asOf) return { days: 0, periods: [] };

  const lastDay = exit && exit < yearEnd ? exit : yearEnd;
  const end = asOf < lastDay ? asOf : lastDay;
  if (end < yearStart || end < join) return { days: 0, periods: [] };

  const before = calculateEarnedAnnualLeave(join, `${year - 1}-12-31`, daysPerMonth);
  const current = calculateEarnedAnnualLeave(join, end, daysPerMonth);
  const periods: AnnualLeavePeriod[] = [];
  let alreadyCounted = before.proratedDays;

  for (let month = before.completedMonths + 1; month <= current.completedMonths; month += 1) {
    const from = addServiceMonths(join, month - 1);
    const to = addServiceMonths(join, month);
    periods.push({ from, to, calendarDays: daysBetween(from, to), completed: true, alreadyCounted, days: daysPerMonth - alreadyCounted });
    alreadyCounted = 0;
  }
  periods.push({
    from: current.lastCompletedDate!,
    to: end,
    calendarDays: current.remainingDays,
    completed: false,
    alreadyCounted,
    days: Math.max(0, current.proratedDays - alreadyCounted),
  });
  return { days: periods.reduce((total, period) => total + period.days, 0), periods };
}

export interface SeniorityPolicy {
  seniority_enabled?: boolean;
  seniority_every_years?: number;
  seniority_extra_days?: number;
}

export function completedServiceYears(joinDate: AnnualLeaveDate, asOf: AnnualLeaveDate): number {
  const join = toDateOnly(joinDate);
  const end = toDateOnly(asOf);
  if (!join || !end || end < join) return 0;
  const years = Number(end.slice(0, 4)) - Number(join.slice(0, 4));
  return end.slice(5) < join.slice(5) ? years - 1 : years;
}

export function calculateSeniorityDays(joinDate: AnnualLeaveDate, asOf: AnnualLeaveDate, policy?: SeniorityPolicy): number {
  if (!policy?.seniority_enabled) return 0;
  const every = Math.max(1, Math.round(policy.seniority_every_years ?? 3));
  const extra = Math.max(0, policy.seniority_extra_days ?? 0);
  return roundDays(Math.floor(completedServiceYears(joinDate, asOf) / every) * extra);
}

function matchesContractList(contractType: string, list: readonly string[]): boolean {
  return list.some((item) => {
    const target = item.trim().toLowerCase();
    return target.length > 0 && contractType.includes(target);
  });
}

export function isContractEligibleForAnnualLeave(
  contractType?: string | null,
  excludedContractTypes: readonly string[] = [],
  eligibleContractTypes: readonly string[] = [],
): boolean {
  const normalized = contractType?.trim().toLowerCase();
  if (!normalized) return false;
  if (/\bintern(ship)?\b/.test(normalized)) return true;
  if (eligibleContractTypes.length > 0 && !matchesContractList(normalized, eligibleContractTypes)) return false;
  return !matchesContractList(normalized, excludedContractTypes);
}
