/**
 * Annual Leave (AL) Proration & Entitlement System Utilities
 * Based on Cambodia Labour Law & Company Leave System Specification
 */

export interface ALJoinProrateBracket {
  range: string;
  days: number;
  description: string;
}


export const CONTRACT_TYPES_EXCLUDED_FROM_AL = ["Internship", "Trainee"];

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


export function isContractAllowedAL(contractType?: string | null): boolean {
  if (!contractType) return true;
  return !CONTRACT_TYPES_EXCLUDED_FROM_AL.some((t) =>
    contractType.toLowerCase().includes(t.toLowerCase())
  );
}


export function calculateAnnualLeaveFromJoinDate(
  joinDate: Date | string,
  targetYear: number = new Date().getFullYear(),
  baseAnnualDays: number = 18
): number {
  const j = new Date(joinDate);
  if (isNaN(j.getTime())) return baseAnnualDays;

  if (j.getFullYear() === targetYear) {
    const startMonthProrate = calculateJoinMonthProrateAL(j);
    const remainingMonths = 12 - (j.getMonth() + 1);
    const total = startMonthProrate + remainingMonths * 1.5;
    return Math.min(baseAnnualDays, Math.round(total * 10) / 10);
  }

  if (j.getFullYear() > targetYear) {
    return 0;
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
