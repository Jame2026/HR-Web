/**
 * Annual Leave (AL) Proration & Entitlement System Utilities
 * Based on Cambodia Labour Law & Company Leave System Specification
 */

export interface ALJoinProrateBracket {
  range: string;
  days: number;
  description: string;
}

export const AL_PRORATE_FORMULA_BRACKETS: ALJoinProrateBracket[] = [
  { range: ">= 21 days", days: 1.5, description: "21+ compensable days to end of month (1.5 days)" },
  { range: "15 to 20 days", days: 1.0, description: "15–20 compensable days to end of month (1.0 day)" },
  { range: "< 15 days", days: 0.0, description: "Less than 15 compensable days (0 days)" },
];

export const CONTRACT_TYPES_EXCLUDED_FROM_AL = ["Internship", "Trainee"];

/**
 * Calculates compensable days from a given date to the end of that month:
 * daysInMonth - date.getDate() + 1
 */
export function calculateCompensableDays(date: Date | string): number {
  const d = new Date(date);
  if (isNaN(d.getTime())) return 0;
  const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return Math.max(0, daysInMonth - d.getDate() + 1);
}

/**
 * Calculates the prorated AL days for an employee's start/probation/join month
 * based on compensable days to end of month:
 * - < 15 days = 0
 * - 15 to 20 days = 1.0
 * - >= 21 days = 1.5
 */
export function calculateJoinMonthProrateAL(joinDate: Date | string): number {
  const compensableDays = calculateCompensableDays(joinDate);
  if (compensableDays < 15) return 0.0;
  if (compensableDays <= 20) return 1.0;
  return 1.5;
}

/**
 * Calculates prorate days for an exiting employee's last month:
 * - < 15 days worked in final month = 0.0
 * - 15 to 20 days worked = 1.0
 * - >= 21 days worked = 1.5
 */
export function calculateExitMonthProrateAL(lastWorkingDay: Date | string): number {
  const d = new Date(lastWorkingDay);
  if (isNaN(d.getTime())) return 0;
  const day = d.getDate();

  if (day < 15) return 0.0;
  if (day <= 20) return 1.0;
  return 1.5;
}

/**
 * Checks if a contract type is allowed to use Annual Leave.
 * Note: Staff on probation automatically accrue AL from joining date.
 */
export function isContractAllowedAL(contractType?: string | null): boolean {
  if (!contractType) return true;
  return !CONTRACT_TYPES_EXCLUDED_FROM_AL.some((t) =>
    contractType.toLowerCase().includes(t.toLowerCase())
  );
}

/**
 * Calculates the AL balance accrued upon passing probation or auto-confirmed from joining date:
 * Counts 1.5 days per month starting from joining date,
 * with start month prorated by compensable days (< 15 = 0, 15..20 = 1, >= 21 = 1.5).
 */
export function calculateProbationCompletionAL(
  joinDate: Date | string,
  passDate?: Date | string
): number {
  const j = new Date(joinDate);
  const p = passDate ? new Date(passDate) : new Date();
  if (isNaN(j.getTime())) return 4.5;

  const startMonthProrate = calculateJoinMonthProrateAL(j);
  const monthsDiff =
    (p.getFullYear() - j.getFullYear()) * 12 + (p.getMonth() - j.getMonth());

  const baseline = Math.max(0, monthsDiff - 1) * 1.5 + startMonthProrate;
  return Math.max(1.5, Math.round(baseline * 10) / 10);
}

/**
 * Calculates annual leave entitlement for current year starting from joining date:
 * - Start month: compensable days (< 15: 0, 15 to 20: 1.0, >= 21: 1.5)
 * - Remaining months of year: 1.5 days/month
 * Automatically confirmed from joining date.
 */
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

  // Seniority rule: +1 day for every 3 years of continuous service
  const today = new Date();
  let completedYears = today.getFullYear() - j.getFullYear();
  const m = today.getMonth() - j.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < j.getDate())) {
    completedYears = Math.max(0, completedYears - 1);
  }
  const seniorityDays = Math.floor(Math.max(0, completedYears) / 3);
  return baseAnnualDays + seniorityDays;
}
