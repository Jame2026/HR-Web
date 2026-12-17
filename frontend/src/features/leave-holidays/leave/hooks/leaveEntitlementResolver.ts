import type { Employee, LeaveTypePolicy } from "../types";
import {
  getLeaveTypeSlug,
  resolveAnnualAllowance,
  resolveLeaveTypePolicyConfig,
  type LeaveTypePolicyConfig,
} from "../services/leaveSettingsService";
import {
  isContractAllowedAL,
  calculateAnnualLeaveFromJoinDate,
} from "../utils/annualLeaveProrateUtils";
import { pickEntitlementBand } from "../utils/leaveEntitlementRuleBand";
import type { LeaveEntitlementBand, LeaveEntitlementRule } from "../services/leaveEntitlementRuleService";

interface EntitlementResolverParams {
  employeeId: string;
  type: string;
  employees: Employee[];
  myEmployee: Employee | null;
  leaveTypePolicies: LeaveTypePolicy[];
  currentYear: number;
  entitlementRules?: LeaveEntitlementRule[];
}

const SLUG_DEFAULT_DAYS: Record<string, number> = {
  maternity: 90,
  paternity: 3,
  sick: 7,
  special: 7,
  bereavement: 3,
  study: 5,
};

function findPolicy(leaveTypePolicies: LeaveTypePolicy[], slug: string, rawType: string) {
  return leaveTypePolicies.find(
    (p) => getLeaveTypeSlug(p.type) === slug || p.type.toLowerCase() === rawType.toLowerCase()
  );
}

function isExcludedByEntitlementContracts(emp: Employee | null, cfg: LeaveTypePolicyConfig): boolean {
  if (!emp?.contract_type || cfg.excluded_entitlement_contract_types.length === 0) return false;
  const contract = emp.contract_type.trim().toLowerCase();
  return cfg.excluded_entitlement_contract_types.some(
    (item) => item.trim().length > 0 && contract.includes(item.trim().toLowerCase())
  );
}

function applyMonthlyBalanceLimit(
  annualDays: number,
  cfg: LeaveTypePolicyConfig,
  currentYear: number
): number {
  if (cfg.balance_type !== "monthly" && cfg.is_yearly_entitlement) return annualDays;
  const now = new Date();
  const month = currentYear === now.getFullYear() ? now.getMonth() + 1 : 12;
  return Math.round((annualDays / 12) * month * 10) / 10;
}

function bandBalance(band: LeaveEntitlementBand, cfg: LeaveTypePolicyConfig, currentYear: number): number {
  if (band.monthly_days <= 0 || (cfg.balance_type !== "monthly" && cfg.is_yearly_entitlement)) {
    return applyMonthlyBalanceLimit(band.annual_days, cfg, currentYear);
  }
  const now = new Date();
  const month = currentYear === now.getFullYear() ? now.getMonth() + 1 : 12;
  return Math.round(band.monthly_days * month * 10) / 10;
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function resolveEmployeeEntitlement({
  employeeId,
  type,
  employees,
  myEmployee,
  leaveTypePolicies,
  currentYear,
  entitlementRules = [],
}: EntitlementResolverParams): number | null {
  const slug = getLeaveTypeSlug(type);
  const policy = findPolicy(leaveTypePolicies, slug, type);
  const cfg = policy?.policy_config ?? resolveLeaveTypePolicyConfig({ code: slug, name: type });
  const emp =
    employees.find((e) => e.id === employeeId) ||
    (myEmployee?.id === employeeId ? myEmployee : null);

  if (isExcludedByEntitlementContracts(emp, cfg)) return 0;
  const band = emp ? pickEntitlementBand(entitlementRules, type, emp, todayIso()) : null;

  if (slug === "annual") {
    if (
      emp?.contract_type &&
      !isContractAllowedAL(emp.contract_type, cfg.excluded_entitlement_contract_types, cfg.eligible_entitlement_contract_types)
    ) {
      return 0;
    }

    const baseDays = band ? band.annual_days : resolveAnnualAllowance(cfg, emp?.annual_leave_days);
    const dateStr = emp?.start_date || emp?.join_date;
    let resolved = baseDays;
    if (dateStr) {
      const joinDate = new Date(dateStr);
      if (!isNaN(joinDate.getTime())) {
        resolved = calculateAnnualLeaveFromJoinDate(joinDate, currentYear, baseDays, cfg);
      }
    }
    return applyMonthlyBalanceLimit(resolved, cfg, currentYear);
  }

  if (slug === "maternity" && emp?.gender?.toLowerCase() === "male") return 0;
  if (slug === "paternity" && emp?.gender?.toLowerCase() === "female") return 0;
  if (slug === "unpaid" || policy?.is_unpaid) return slug === "unpaid" ? 0 : null;
  if (band) return bandBalance(band, cfg, currentYear);
  if (slug === "compensatory") return policy?.default_days != null ? policy.default_days : 0;

  const fallback = SLUG_DEFAULT_DAYS[slug];
  if (fallback !== undefined) {
    const annual = policy?.default_days && policy.default_days > 0 ? policy.default_days : fallback;
    return applyMonthlyBalanceLimit(annual, cfg, currentYear);
  }

  const base = policy?.default_days != null ? policy.default_days : 0;
  return applyMonthlyBalanceLimit(base, cfg, currentYear);
}
