import {
  defaultLeaveTypePolicyConfig,
  resolveAnnualAllowance,
  type LeaveTypePolicyConfig,
} from "../services/leaveSettingsService";
import { pickEarningRule, roundByPolicy } from "./leavePartialMonthRules";
import { countWorkingDays } from "./leaveWorkingWeek";

function resolvePolicy(policy?: Partial<LeaveTypePolicyConfig>): LeaveTypePolicyConfig {
  return { ...defaultLeaveTypePolicyConfig("AL"), ...policy };
}

function roundForPolicy(value: number, policy: LeaveTypePolicyConfig): number {
  return roundByPolicy(value, policy.rounding_precision, policy.rounding_method);
}

function matchesContractList(normalized: string, list: readonly string[]): boolean {
  return list.some((item) => {
    const target = item.trim().toLowerCase();
    return target.length > 0 && (normalized === target || normalized.includes(target));
  });
}

export function isContractAllowedAL(
  contractType?: string | null,
  excludedContracts?: readonly string[],
  eligibleContracts?: readonly string[]
): boolean {
  if (!contractType) return true;
  const normalized = contractType.trim().toLowerCase();
  if (eligibleContracts?.length && !matchesContractList(normalized, eligibleContracts)) return false;
  if (excludedContracts?.length && matchesContractList(normalized, excludedContracts)) return false;
  return true;
}

function joinMonthEarning(join: Date, monthlyRate: number, policy: LeaveTypePolicyConfig): number {
  if (!policy.allow_prorate) return roundForPolicy(monthlyRate, policy);
  const daysInMonth = new Date(join.getFullYear(), join.getMonth() + 1, 0).getDate();
  const fromDay = Math.max(1, Math.min(daysInMonth, policy.monthly_prorate_from_day));
  const toDay = Math.max(fromDay, Math.min(daysInMonth, policy.monthly_prorate_to_day));
  if (join.getDate() <= fromDay) return roundForPolicy(monthlyRate, policy);

  const effectiveStart = join.getDate();
  const rangeStart = new Date(join.getFullYear(), join.getMonth(), effectiveStart);
  const rangeEnd = new Date(join.getFullYear(), join.getMonth(), toDay);
  const workedDays =
    policy.actual_working_day_mode === "actual_shift"
      ? countWorkingDays(rangeStart, rangeEnd, policy.working_week)
      : Math.max(0, toDay - effectiveStart + 1);
  if (workedDays <= 0) return 0;

  switch (policy.partial_month_method) {
    case "full_month":
      return roundForPolicy(monthlyRate, policy);
    case "none":
      return 0;
    case "earning_rules":
      return roundForPolicy(pickEarningRule(policy.partial_month_rules, workedDays)?.earning ?? 0, policy);
    default: {
      const monthStart = new Date(join.getFullYear(), join.getMonth(), fromDay);
      const monthEnd = new Date(join.getFullYear(), join.getMonth(), toDay);
      const divisor =
        policy.prorate_template === "manual"
          ? Math.max(1, policy.prorate_manual_days)
          : policy.prorate_template === "actual_shift"
          ? countWorkingDays(monthStart, monthEnd, policy.working_week)
          : daysInMonth;
      if (divisor <= 0) return 0;
      return roundForPolicy(Math.min(monthlyRate, (monthlyRate / divisor) * workedDays), policy);
    }
  }
}

function completedServiceYears(join: Date, asOf: Date): number {
  let years = asOf.getFullYear() - join.getFullYear();
  const monthDiff = asOf.getMonth() - join.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && asOf.getDate() < join.getDate())) years -= 1;
  return Math.max(0, years);
}

export function calculateSeniorityDays(join: Date, asOf: Date, policy?: Partial<LeaveTypePolicyConfig>): number {
  const cfg = resolvePolicy(policy);
  if (!cfg.seniority_enabled) return 0;
  const every = Math.max(1, Math.round(cfg.seniority_every_years));
  return Math.round(Math.floor(completedServiceYears(join, asOf) / every) * Math.max(0, cfg.seniority_extra_days) * 10) / 10;
}

export function calculateAnnualLeaveFromJoinDate(
  joinDate: Date | string,
  targetYear: number = new Date().getFullYear(),
  baseAnnualDays: number = 0,
  policy?: Partial<LeaveTypePolicyConfig>
): number {
  const cfg = resolvePolicy(policy);
  const allowance = resolveAnnualAllowance(cfg, baseAnnualDays);
  const j = new Date(joinDate);
  if (isNaN(j.getTime())) return allowance;

  if (j.getFullYear() > targetYear) return 0;

  if (j.getFullYear() === targetYear) {
    if (!cfg.allow_prorate && cfg.is_yearly_entitlement) return allowance;
    const monthlyRate = cfg.monthly_entitlement_source === "fixed" ? cfg.fixed_monthly_entitlement_days : allowance / 12;
    const startMonthEarning = joinMonthEarning(j, monthlyRate, cfg);
    const remainingMonths = 12 - (j.getMonth() + 1);
    const total = startMonthEarning + remainingMonths * roundForPolicy(monthlyRate, cfg);
    return Math.min(allowance, roundForPolicy(total, cfg));
  }

  const today = new Date();
  const yearEnd = new Date(targetYear, 11, 31);
  const asOf = today < yearEnd ? today : yearEnd;
  return allowance + calculateSeniorityDays(j, asOf, cfg);
}
