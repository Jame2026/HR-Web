import type { Employee, LeaveTypeBalanceStats, LeaveTypePolicy } from "../types";
import {
  getLeaveTypeSlug,
  resolveAnnualAllowance,
  resolveLeaveTypePolicyConfig,
} from "../services/leaveSettingsService";
import { calculateAnnualLeaveFromJoinDate } from "./annualLeaveProrateUtils";
import { roundOneDecimal } from "./leaveBalanceMath";

export interface LeaveBalance {
  eligible: boolean;
  reason: string | null;
  entitlement: number;
  used: number;
  available: number;
  accrued: number;
}

export type EmployeeWorkStatusKey = "probation" | "intern" | "employed";

export interface EmployeeWorkStatus {
  key: EmployeeWorkStatusKey;
  label: string;
  badgeClass: string;
}

type EmployeeStatusFacts = Pick<
  Employee,
  "contract_type" | "employment_type" | "employee_level" | "hiring_status" | "status"
>;

/**
 * One place that decides whether an employee is on probation, an intern,
 * or a confirmed employee. Used by the status badge and annual leave eligibility.
 */
export function getEmployeeWorkStatus(employee?: EmployeeStatusFacts | null): EmployeeWorkStatus {
  const tokens = [
    employee?.contract_type,
    employee?.employment_type,
    employee?.employee_level,
    employee?.hiring_status,
    employee?.status,
  ]
    .map((value) => (value || "").trim().toLowerCase())
    .filter(Boolean);

  if (tokens.some((value) => value.includes("probation"))) {
    return { key: "probation", label: "Probation", badgeClass: "bg-amber-500" };
  }
  if (tokens.some((value) => /intern|trainee/.test(value))) {
    return { key: "intern", label: "Intern", badgeClass: "bg-sky-600" };
  }
  return { key: "employed", label: "Employed", badgeClass: "bg-[#10b981]" };
}

export function isEmployeeOnProbationOrInternship(employee?: EmployeeStatusFacts | null): boolean {
  const key = getEmployeeWorkStatus(employee).key;
  return key === "probation" || key === "intern";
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

/** Actual annual days accrued from the join date, ignoring probation eligibility. */
function calculateAccruedAnnualDays(
  employee: Employee | null,
  year: number,
  leaveTypePolicies: LeaveTypePolicy[]
): number {
  const cfg = annualPolicyConfig(leaveTypePolicies);
  const allowance = resolveAnnualAllowance(cfg, employee?.annual_leave_days);
  const dateStr = employee?.start_date || employee?.join_date;
  if (!dateStr) return roundOneDecimal(allowance);
  const joinDate = new Date(dateStr);
  if (Number.isNaN(joinDate.getTime())) return roundOneDecimal(allowance);
  return roundOneDecimal(calculateAnnualLeaveFromJoinDate(joinDate, year, allowance, cfg));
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

    if (slug !== "annual") {
      const entitlement = roundOneDecimal(toNumber(stats.balance));
      return {
        eligible: true,
        reason: null,
        entitlement,
        used: roundOneDecimal(toNumber(stats.used)),
        available: Math.max(0, roundOneDecimal(toNumber(stats.available))),
        accrued: entitlement,
      };
    }

    const accrued = calculateAccruedAnnualDays(employee, year, deps.leaveTypePolicies);
    if (isEmployeeOnProbationOrInternship(employee)) {
      return {
        eligible: false,
        reason: "Not eligible during probation",
        entitlement: 0,
        used: 0,
        available: 0,
        accrued,
      };
    }

    return {
      eligible: true,
      reason: null,
      entitlement: roundOneDecimal(toNumber(stats.balance)),
      used: roundOneDecimal(toNumber(stats.used)),
      available: Math.max(0, roundOneDecimal(toNumber(stats.available))),
      accrued,
    };
  };
}
