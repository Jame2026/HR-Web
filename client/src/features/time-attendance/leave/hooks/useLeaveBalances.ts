import { useMemo, useCallback } from "react";
import type {
  LeaveRequest,
  Employee,
  LeaveTypePolicy,
  LeaveStats,
  LeaveTypeBalanceStats,
} from "../types";
import { toYMD } from "../dateUtils";
import { getLeaveTypeSlug } from "../services/leaveSettingsService";
import { resolveEmployeeEntitlement } from "./leaveEntitlementResolver";

interface UseLeaveBalancesProps {
  requests: LeaveRequest[];
  calendarRequests: LeaveRequest[];
  employees: Employee[];
  myEmployee: Employee | null;
  leaveTypePolicies: LeaveTypePolicy[];
}

export function useLeaveBalances({
  requests,
  calendarRequests,
  employees,
  myEmployee,
  leaveTypePolicies,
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

  const getUsedDays = useCallback(
    (employeeId: string, type: string): number => {
      const targetSlug = getLeaveTypeSlug(type);
      return requests
        .filter(
          (r) =>
            r.employee_id === employeeId &&
            (getLeaveTypeSlug(r.leave_type) === targetSlug || r.leave_type === type) &&
            r.status === "approved" &&
            new Date(r.start_date).getFullYear() === currentYear
        )
        .reduce((sum, r) => sum + (r.days || 0), 0);
    },
    [requests, currentYear]
  );

  const getPendingDays = useCallback(
    (employeeId: string, type: string): number => {
      const targetSlug = getLeaveTypeSlug(type);
      return requests
        .filter(
          (r) =>
            r.employee_id === employeeId &&
            (getLeaveTypeSlug(r.leave_type) === targetSlug || r.leave_type === type) &&
            r.status === "pending" &&
            new Date(r.start_date).getFullYear() === currentYear
        )
        .reduce((sum, r) => sum + (r.days || 0), 0);
    },
    [requests, currentYear]
  );

  const getRemaining = useCallback(
    (employeeId: string, type: string): number | null => {
      const entitlement = getEntitlement(employeeId, type);
      if (entitlement === null) return null;
      const used = getUsedDays(employeeId, type);
      const pending = getPendingDays(employeeId, type);
      return Math.max(0, entitlement - used - pending);
    },
    [getEntitlement, getUsedDays, getPendingDays]
  );

  const getLeaveTypeStats = useCallback(
    (employeeId: string, type: string): LeaveTypeBalanceStats => {
      const slug = getLeaveTypeSlug(type);
      const policy = leaveTypePolicies.find((p) => getLeaveTypeSlug(p.type) === slug);
      const isUnpaid = slug === "unpaid" || Boolean(policy?.is_unpaid);
      const entitlement = getEntitlement(employeeId, type);
      const used = getUsedDays(employeeId, type);
      const pending = getPendingDays(employeeId, type);

      if (isUnpaid) {
        return {
          balance: 0,
          used,
          available: 0,
          pending,
          isUnpaid: true,
        };
      }

      const numEntitlement = entitlement !== null ? entitlement : 0;
      const available = Math.max(0, numEntitlement - used - pending);

      return {
        balance: numEntitlement,
        used,
        available,
        pending,
        isUnpaid: false,
      };
    },
    [getEntitlement, getUsedDays, getPendingDays, leaveTypePolicies]
  );

  const stats: LeaveStats = useMemo(() => {
    const targetEmpId = myEmployee?.id || "";
    const myAnnualUsed = targetEmpId ? getUsedDays(targetEmpId, "annual") : 0;
    const myAnnualPending = targetEmpId ? getPendingDays(targetEmpId, "annual") : 0;
    const myAnnualEntitlement = targetEmpId
      ? (getEntitlement(targetEmpId, "annual") ?? (myEmployee?.annual_leave_days ?? 18))
      : (myEmployee?.annual_leave_days ?? 18);
    const myAnnualRemaining = targetEmpId
      ? getRemaining(targetEmpId, "annual") ?? myAnnualEntitlement
      : myAnnualEntitlement;

    const todayStr = toYMD(new Date());
    const currentlyOnLeaveCount = calendarRequests.filter(
      (r) => todayStr >= r.start_date && todayStr <= r.end_date
    ).length;

    return {
      pending: requests.filter((r) => r.status === "pending").length,
      approved: requests.filter((r) => r.status === "approved").length,
      rejected: requests.filter((r) => r.status === "rejected").length,
      totalApprovedDays: requests
        .filter((r) => r.status === "approved")
        .reduce((sum, r) => sum + (r.days || 0), 0),
      onLeaveToday: currentlyOnLeaveCount,
      myAnnualRemaining,
      myAnnualEntitlement,
      myAnnualUsed,
      myAnnualPending,
    };
  }, [myEmployee, requests, calendarRequests, getUsedDays, getPendingDays, getRemaining, getEntitlement]);

  return {
    getEntitlement,
    getUsedDays,
    getPendingDays,
    getRemaining,
    getLeaveTypeStats,
    stats,
  };
}
