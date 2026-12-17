import { useMemo, useCallback } from "react";
import type {
  LeaveRequest,
  Employee,
  LeaveTypePolicy,
  LeaveStats,
  LeaveTypeBalanceStats,
} from "../types";
import { toYMD } from "../dateUtils";
import { isConfirmedLeaveStatus } from "../utils/leaveDisplayUtils";
import {
  getLeaveTypeSlug,
  resolveLeaveTypePolicyConfig,
} from "../services/leaveSettingsService";
import { resolveEmployeeEntitlement } from "./leaveEntitlementResolver";
import {
  computeAnnualAvailabilityFromRows,
  roundOneDecimal,
} from "../utils/leaveBalanceMath";
import { createGetLeaveBalance } from "../utils/leaveBalance";
import type { LeaveEntitlementRule } from "../services/leaveEntitlementRuleService";

/** Annual leave carried from the previous year is capped at this many days by default. */
export const ANNUAL_CARRY_FORWARD_CAP = 6;

interface UseLeaveBalancesProps {
  requests: LeaveRequest[];
  calendarRequests: LeaveRequest[];
  employees: Employee[];
  myEmployee: Employee | null;
  leaveTypePolicies: LeaveTypePolicy[];
  /** Persisted carried_in for the current year; when absent the previous year is recomputed. */
  getCarriedForward?: (employeeId: string) => number;
  entitlementRules?: LeaveEntitlementRule[];
}

export function useLeaveBalances({
  requests,
  calendarRequests,
  employees,
  myEmployee,
  leaveTypePolicies,
  getCarriedForward,
  entitlementRules,
}: UseLeaveBalancesProps) {
  const currentYear = new Date().getFullYear();

  const annualPolicyConfig = useMemo(() => {
    const annualPolicy = leaveTypePolicies.find((p) => getLeaveTypeSlug(p.type) === "annual");
    return resolveLeaveTypePolicyConfig({ code: "AL", policy_config: annualPolicy?.policy_config });
  }, [leaveTypePolicies]);

  const getEntitlement = useCallback(
    (employeeId: string, type: string): number | null => {
      return resolveEmployeeEntitlement({
        employeeId,
        type,
        employees,
        myEmployee,
        leaveTypePolicies,
        currentYear,
        entitlementRules,
      });
    },
    [employees, myEmployee, leaveTypePolicies, currentYear, entitlementRules]
  );

  const matchingYearRequests = useCallback(
    (employeeId: string, type: string, year: number) => {
      const targetSlug = getLeaveTypeSlug(type);
      return requests.filter(
        (r) =>
          r.employee_id === employeeId &&
          (getLeaveTypeSlug(r.leave_type) === targetSlug || r.leave_type === type) &&
          new Date(r.start_date).getFullYear() === year
      );
    },
    [requests]
  );

  const getDaysInYear = useCallback(
    (employeeId: string, type: string, statusMatch: (status?: string | null) => boolean, year: number): number => {
      return matchingYearRequests(employeeId, type, year)
        .filter((r) => statusMatch(r.status))
        .reduce((sum, r) => sum + (r.days || 0), 0);
    },
    [matchingYearRequests]
  );

  const getUsedDays = useCallback(
    (employeeId: string, type: string): number =>
      getDaysInYear(employeeId, type, isConfirmedLeaveStatus, currentYear),
    [getDaysInYear, currentYear]
  );

  const getPendingDays = useCallback(
    (employeeId: string, type: string): number =>
      getDaysInYear(employeeId, type, (status) => status === "pending", currentYear),
    [getDaysInYear, currentYear]
  );

  const getCarryForwardDays = useCallback(
    (employeeId: string): number => {
      if (!annualPolicyConfig.allow_carry_over) return 0;
      const rawCarry = (() => {
        if (getCarriedForward) return getCarriedForward(employeeId);
        const previousYear = currentYear - 1;
        const previousEntitlement = resolveEmployeeEntitlement({
          employeeId,
          type: "annual",
          employees,
          myEmployee,
          leaveTypePolicies,
          currentYear: previousYear,
        });
        if (previousEntitlement === null) return 0;
        const leftover =
          previousEntitlement -
          getDaysInYear(employeeId, "annual", isConfirmedLeaveStatus, previousYear) -
          getDaysInYear(employeeId, "annual", (status) => status === "pending", previousYear);
        if (leftover < annualPolicyConfig.carry_over_min_balance) return 0;
        return Math.max(0, leftover);
      })();
      return roundOneDecimal(Math.min(rawCarry, annualPolicyConfig.max_carry_over_days));
    },
    [annualPolicyConfig, currentYear, employees, myEmployee, leaveTypePolicies, getDaysInYear, getCarriedForward]
  );

  const computeAnnualAvailability = useCallback(
    (employeeId: string, entitlement: number, asOfDate?: string) => {
      const yearRows = matchingYearRequests(employeeId, "annual", currentYear).filter(
        (r) => isConfirmedLeaveStatus(r.status) || r.status === "pending"
      );
      const rate = leaveTypePolicies.find((p) => getLeaveTypeSlug(p.type) === "annual")?.rate ?? 1;
      return computeAnnualAvailabilityFromRows({
        yearRows,
        entitlement,
        carriedIn: getCarryForwardDays(employeeId),
        rate,
        policyConfig: annualPolicyConfig,
        currentYear,
        asOfDate: asOfDate ? asOfDate.slice(0, 10) : toYMD(new Date()),
      });
    },
    [annualPolicyConfig, currentYear, getCarryForwardDays, leaveTypePolicies, matchingYearRequests]
  );

  const getRemaining = useCallback(
    (employeeId: string, type: string, asOfDate?: string): number | null => {
      const entitlement = getEntitlement(employeeId, type);
      if (entitlement === null) return null;
      const slug = getLeaveTypeSlug(type);
      if (slug === "annual") {
        return computeAnnualAvailability(employeeId, entitlement, asOfDate).available;
      }
      const policy = leaveTypePolicies.find((p) => getLeaveTypeSlug(p.type) === slug);
      const rate = policy?.rate ?? 1;
      const used = roundOneDecimal(getUsedDays(employeeId, type) * rate);
      const pending = roundOneDecimal(getPendingDays(employeeId, type) * rate);
      return roundOneDecimal(Math.max(0, entitlement - used - pending));
    },
    [computeAnnualAvailability, getEntitlement, getPendingDays, getUsedDays, leaveTypePolicies]
  );

  const getLeaveTypeStats = useCallback(
    (employeeId: string, type: string): LeaveTypeBalanceStats => {
      const slug = getLeaveTypeSlug(type);
      const policy = leaveTypePolicies.find((p) => getLeaveTypeSlug(p.type) === slug);
      const isUnpaid = slug === "unpaid" || Boolean(policy?.is_unpaid);
      const entitlement = getEntitlement(employeeId, type);
      const used = getUsedDays(employeeId, type);
      const pending = getPendingDays(employeeId, type);
      const carriedForward = slug === "annual" ? getCarryForwardDays(employeeId) : 0;

      if (isUnpaid) {
        return { balance: 0, used, available: 0, pending, isUnpaid: true };
      }

      if (slug === "annual" && entitlement !== null) {
        const annual = computeAnnualAvailability(employeeId, entitlement);
        return {
          balance: roundOneDecimal(entitlement + annual.remainingCarry),
          used,
          available: annual.available,
          pending,
          carriedForward: annual.remainingCarry,
          isUnpaid: false,
        };
      }

      const numEntitlement = entitlement !== null ? entitlement : 0;
      const rate = policy?.rate ?? 1;
      const available = roundOneDecimal(Math.max(0, numEntitlement - (used + pending) * rate));

      return {
        balance: numEntitlement,
        used,
        available,
        pending,
        carriedForward,
        isUnpaid: false,
      };
    },
    [computeAnnualAvailability, getEntitlement, getCarryForwardDays, getUsedDays, getPendingDays, leaveTypePolicies]
  );

  const getLeaveBalance = useCallback(
    (employeeId: string, year: number = currentYear, type: string = "annual") =>
      createGetLeaveBalance({
        employees,
        myEmployee,
        leaveTypePolicies,
        getLeaveTypeStats,
      })(employeeId, year, type),
    [employees, myEmployee, leaveTypePolicies, getLeaveTypeStats, currentYear]
  );

  const stats: LeaveStats = useMemo(() => {
    const targetEmpId = myEmployee?.id || "";
    const myAnnualUsed = targetEmpId ? getUsedDays(targetEmpId, "annual") : 0;
    const myAnnualPending = targetEmpId ? getPendingDays(targetEmpId, "annual") : 0;
    const myAnnualBase = targetEmpId
      ? (getEntitlement(targetEmpId, "annual") ?? (myEmployee?.annual_leave_days ?? 18))
      : (myEmployee?.annual_leave_days ?? 18);
    const myAnnualCarry = targetEmpId ? getCarryForwardDays(targetEmpId) : 0;
    const myAnnualEntitlement = roundOneDecimal(myAnnualBase + myAnnualCarry);
    const myAnnualRemaining = targetEmpId
      ? getRemaining(targetEmpId, "annual") ?? myAnnualEntitlement
      : myAnnualEntitlement;

    const todayStr = toYMD(new Date());
    const currentlyOnLeaveCount = calendarRequests.filter(
      (r) => todayStr >= r.start_date && todayStr <= r.end_date
    ).length;

    return {
      pending: requests.filter((r) => r.status === "pending").length,
      approved: requests.filter((r) => isConfirmedLeaveStatus(r.status)).length,
      rejected: requests.filter((r) => r.status === "rejected").length,
      totalApprovedDays: requests
        .filter((r) => isConfirmedLeaveStatus(r.status))
        .reduce((sum, r) => sum + (r.days || 0), 0),
      onLeaveToday: currentlyOnLeaveCount,
      myAnnualRemaining,
      myAnnualEntitlement,
      myAnnualUsed,
      myAnnualPending,
    };
  }, [myEmployee, requests, calendarRequests, getUsedDays, getPendingDays, getRemaining, getEntitlement, getCarryForwardDays]);

  return {
    getEntitlement,
    getUsedDays,
    getPendingDays,
    getRemaining,
    getLeaveTypeStats,
    getLeaveBalance,
    stats,
  };
}
