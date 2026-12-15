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
import { getLeaveTypeSlug } from "../services/leaveSettingsService";
import { resolveEmployeeEntitlement } from "./leaveEntitlementResolver";

/** Annual leave carried from the previous year is capped at this many days. */
export const ANNUAL_CARRY_FORWARD_CAP = 6;

interface UseLeaveBalancesProps {
  requests: LeaveRequest[];
  calendarRequests: LeaveRequest[];
  employees: Employee[];
  myEmployee: Employee | null;
  leaveTypePolicies: LeaveTypePolicy[];
  /** Persisted carried_in for the current year; when absent the previous year is recomputed. */
  getCarriedForward?: (employeeId: string) => number;
}

export function useLeaveBalances({
  requests,
  calendarRequests,
  employees,
  myEmployee,
  leaveTypePolicies,
  getCarriedForward,
}: UseLeaveBalancesProps) {
  const currentYear = new Date().getFullYear();

  const getEntitlement = useCallback(
    (employeeId: string, type: string): number | null => {
      return resolveEmployeeEntitlement({
        employeeId,
        type,
        employees,
        myEmployee,
        leaveTypePolicies,
        currentYear,
      });
    },
    [employees, myEmployee, leaveTypePolicies, currentYear]
  );

  const getDaysInYear = useCallback(
    (employeeId: string, type: string, statusMatch: (status?: string | null) => boolean, year: number): number => {
      const targetSlug = getLeaveTypeSlug(type);
      return requests
        .filter(
          (r) =>
            r.employee_id === employeeId &&
            (getLeaveTypeSlug(r.leave_type) === targetSlug || r.leave_type === type) &&
            statusMatch(r.status) &&
            new Date(r.start_date).getFullYear() === year
        )
        .reduce((sum, r) => sum + (r.days || 0), 0);
    },
    [requests]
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

  /**
   * Annual leave left unused last year, carried into this year and capped at
   * ANNUAL_CARRY_FORWARD_CAP: 10 days left over carries 6, 4 days carries 4.
   */
  const getCarryForwardDays = useCallback(
    (employeeId: string): number => {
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
      return Math.min(Math.max(0, leftover), ANNUAL_CARRY_FORWARD_CAP);
    },
    [currentYear, employees, myEmployee, leaveTypePolicies, getDaysInYear, getCarriedForward]
  );

  const getRemaining = useCallback(
    (employeeId: string, type: string): number | null => {
      const entitlement = getEntitlement(employeeId, type);
      if (entitlement === null) return null;
      const carried = getLeaveTypeSlug(type) === "annual" ? getCarryForwardDays(employeeId) : 0;
      const used = getUsedDays(employeeId, type);
      const pending = getPendingDays(employeeId, type);
      return Math.max(0, entitlement + carried - used - pending);
    },
    [getEntitlement, getCarryForwardDays, getUsedDays, getPendingDays]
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
        return {
          balance: 0,
          used,
          available: 0,
          pending,
          isUnpaid: true,
        };
      }

      const numEntitlement = (entitlement !== null ? entitlement : 0) + carriedForward;
      const available = Math.max(0, numEntitlement - used - pending);

      return {
        balance: numEntitlement,
        used,
        available,
        pending,
        carriedForward,
        isUnpaid: false,
      };
    },
    [getEntitlement, getCarryForwardDays, getUsedDays, getPendingDays, leaveTypePolicies]
  );

  const stats: LeaveStats = useMemo(() => {
    const targetEmpId = myEmployee?.id || "";
    const myAnnualUsed = targetEmpId ? getUsedDays(targetEmpId, "annual") : 0;
    const myAnnualPending = targetEmpId ? getPendingDays(targetEmpId, "annual") : 0;
    const myAnnualBase = targetEmpId
      ? (getEntitlement(targetEmpId, "annual") ?? (myEmployee?.annual_leave_days ?? 18))
      : (myEmployee?.annual_leave_days ?? 18);
    const myAnnualEntitlement = myAnnualBase + (targetEmpId ? getCarryForwardDays(targetEmpId) : 0);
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
    stats,
  };
}
