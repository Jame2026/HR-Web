import type { Employee, LeaveTypeBalanceStats, LeaveTypePolicy } from "../types";
import {
  getLeaveTypeSlug,
  resolveLeaveTypePolicyConfig,
} from "../services/leaveSettingsService";
import { employeeAnnualLeave } from "./employeeAnnualLeave";
import { roundOneDecimal } from "./leaveBalanceMath";
import { getEmployeeWorkStatus, type EmployeeWorkStatus } from "./employeeWorkStatus";

export interface LeaveBalance {
  eligible: boolean;
  reason: string | null;
  entitlement: number;
  used: number;
  available: number;
  accrued: number;
  workStatus: EmployeeWorkStatus;
}

function toNumber(value: number | string | undefined | null): number {
  if (value === "No limit" || value === "Unlimited" || value === undefined || value === null) return 0;
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function annualPolicyConfig(leaveTypePolicies: LeaveTypePolicy[]) {
  const annualPolicy = leaveTypePolicies.find((p) => getLeaveTypeSlug(p.type) === "annual");
  return resolveLeaveTypePolicyConfig({ code: "AL", policy_config: annualPolicy?.policy_config });
}


export interface LeaveBalanceDeps {
  employees: Employee[];
  myEmployee: Employee | null;
  leaveTypePolicies: LeaveTypePolicy[];
  getLeaveTypeStats: (employeeId: string, type: string) => LeaveTypeBalanceStats;
}

/**
 * Single source of truth for leave numbers on the Create Leave page.
 * Returns the same values for the ring card and the leave summary.
 */
export function createGetLeaveBalance(deps: LeaveBalanceDeps) {
  return function getLeaveBalance(
    employeeId: string,
    year: number = new Date().getFullYear(),
    type: string = "annual"
  ): LeaveBalance {
    const slug = getLeaveTypeSlug(type);
    const employee =
      deps.employees.find((e) => e.id === employeeId) ||
      (deps.myEmployee?.id === employeeId ? deps.myEmployee : null);
    const stats = deps.getLeaveTypeStats(employeeId, type);
    const workStatus = getEmployeeWorkStatus(employee, annualPolicyConfig(deps.leaveTypePolicies));

    if (slug !== "annual") {
      const entitlement = roundOneDecimal(toNumber(stats.balance));
      return {
        eligible: true,
        reason: null,
        entitlement,
        used: roundOneDecimal(toNumber(stats.used)),
        available: Math.max(0, roundOneDecimal(toNumber(stats.available))),
        accrued: entitlement,
        workStatus,
      };
    }

    const accrued = employeeAnnualLeave(employee, year, annualPolicyConfig(deps.leaveTypePolicies));
    const rawEntitlement = roundOneDecimal(toNumber(stats.balance));
    const used = roundOneDecimal(toNumber(stats.used));
    if (workStatus.key !== "employed") {
      const entitlement = rawEntitlement > 0 ? rawEntitlement : roundOneDecimal(accrued);
      const available = rawEntitlement > 0
        ? Math.max(0, roundOneDecimal(toNumber(stats.available)))
        : Math.max(0, roundOneDecimal(entitlement - used));
      return {
        eligible: false,
        reason:
          workStatus.key === "intern"
            ? "Not eligible during internship"
            : "Not eligible during probation",
        entitlement,
        used,
        available,
        accrued,
        workStatus,
      };
    }

    return {
      eligible: true,
      reason: null,
      entitlement: rawEntitlement,
      used,
      available: Math.max(0, roundOneDecimal(toNumber(stats.available))),
      accrued,
      workStatus,
    };
  };
}
