import type { LeaveTypePolicyConfig } from "../services/leaveSettingsService";

export const CONTRACT_TYPES_EXCLUDED_FROM_AL = ["Internship", "Trainee"];

function roundOneDecimal(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function calculateCompensableDays(date: Date | string): number {
  const d = new Date(date);
  if (isNaN(d.getTime())) return 0;
  const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return Math.max(0, daysInMonth - d.getDate() + 1);
}

export function calculateJoinMonthProrateAL(joinDate: Date | string): number {
  const compensableDays = calculateCompensableDays(joinDate);
  if (compensableDays < 15) return 0.0;
  if (compensableDays <= 20) return 1.0;
  return 1.5;
}

export function isContractAllowedAL(
  contractType?: string | null,
  excludedContracts?: string[]
): boolean {
  if (!contractType) return true;
  const normalized = contractType.trim().toLowerCase();
  const list =
    excludedContracts && excludedContracts.length > 0
      ? excludedContracts
      : CONTRACT_TYPES_EXCLUDED_FROM_AL;
  return !list.some((t) => normalized.includes(t.trim().toLowerCase()));
}

function countWeekdaysInclusive(start: Date, end: Date): number {
  let total = 0;
  for (let day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
    const weekday = day.getDay();
    if (weekday !== 0 && weekday !== 6) total += 1;
  }
  return total;
}

function joinMonthProrateByPolicy(
  join: Date,
  monthlyRate: number,
  policy?: Partial<LeaveTypePolicyConfig>
): number {
  if (policy?.allow_prorate === false) return roundOneDecimal(monthlyRate);
  const daysInMonth = new Date(join.getFullYear(), join.getMonth() + 1, 0).getDate();
  const fromDay = Math.max(1, Math.min(daysInMonth, policy?.monthly_prorate_from_day ?? 1));
  const toDay = Math.max(fromDay, Math.min(daysInMonth, policy?.monthly_prorate_to_day ?? 31));
  const effectiveStart = Math.max(fromDay, join.getDate());
  const monthStartDate = new Date(join.getFullYear(), join.getMonth(), 1);
  const monthEndDate = new Date(join.getFullYear(), join.getMonth() + 1, 0);
  const rangeStart = new Date(join.getFullYear(), join.getMonth(), effectiveStart);
  const rangeEnd = new Date(join.getFullYear(), join.getMonth(), toDay);
  const calendarWorkedDays = Math.max(0, toDay - effectiveStart + 1);
  const workedDays =
    policy?.actual_working_day_mode === "actual_shift"
      ? countWeekdaysInclusive(rangeStart, rangeEnd)
      : calendarWorkedDays;
  const divisor =
    policy?.prorate_template === "manual"
      ? Math.max(1, policy?.prorate_manual_days ?? 26)
      : policy?.prorate_template === "actual_shift"
      ? countWeekdaysInclusive(monthStartDate, monthEndDate)
      : daysInMonth;
  if (workedDays === 0 || divisor === 0) return 0;
  return roundOneDecimal((monthlyRate / divisor) * workedDays);
}

export function calculateAnnualLeaveFromJoinDate(
  joinDate: Date | string,
  targetYear: number = new Date().getFullYear(),
  baseAnnualDays: number = 18,
  policy?: Partial<LeaveTypePolicyConfig>
): number {
  const j = new Date(joinDate);
  if (isNaN(j.getTime())) return baseAnnualDays;

  if (j.getFullYear() > targetYear) {
    return 0;
  }

  if (j.getFullYear() === targetYear) {
    if (policy?.allow_prorate === false && policy?.is_yearly_entitlement !== false) {
      return baseAnnualDays;
    }
    const monthlyRate = baseAnnualDays / 12;
    const startMonthProrate = joinMonthProrateByPolicy(j, monthlyRate, policy);
    const remainingMonths = 12 - (j.getMonth() + 1);
    const total = startMonthProrate + remainingMonths * monthlyRate;
    return Math.min(baseAnnualDays, roundOneDecimal(total));
  }

  const today = new Date();
  let completedYears = today.getFullYear() - j.getFullYear();
  const m = today.getMonth() - j.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < j.getDate())) {
    completedYears = Math.max(0, completedYears - 1);
  }
  const seniorityDays = Math.floor(Math.max(0, completedYears) / 3);
  return baseAnnualDays + seniorityDays;
}
