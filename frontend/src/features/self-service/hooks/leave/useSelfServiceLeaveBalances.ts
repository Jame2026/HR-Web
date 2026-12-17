import { useMemo, useCallback } from "react";
import type {
  Employee,
  LeaveRequest,
  LeaveTypeBalanceStats,
  LeaveTypePolicy,
} from "@/features/leave-holidays";
import { resolveEmployeeEntitlement, getLeaveTypeSlug, isConfirmedLeaveStatus } from "@/features/leave-holidays";
import { createGetLeaveBalance } from "@/features/leave-holidays/leave/utils/leaveBalance";

interface UseSelfServiceLeaveBalancesProps {
  requests: LeaveRequest[];
  allEmployees: Employee[];
  currentEmployee: Employee | null;
  leaveTypePolicies: LeaveTypePolicy[];
  /** Persisted carried_in for the current year, supplied by useSelfServiceLeave(). */
  getCarriedForward?: (employeeId: string) => number;
}

export function useSelfServiceLeaveBalances({
  requests,
  allEmployees,
  currentEmployee,
  leaveTypePolicies,
  getCarriedForward,
}: UseSelfServiceLeaveBalancesProps) {
  const currentYear = useMemo(() => new Date().getFullYear(), []);

  // Single source of truth: the same Labour Law resolver the Leave module uses, so
  // annual leave is prorated from the join date (and contract/gender gates apply)
  // instead of falling back to the raw `annual_leave_days` column.
  const getEntitlement = useCallback(
    (empId: string, type: string): number | null =>
      resolveEmployeeEntitlement({
        employeeId: empId,
        type,
        employees: allEmployees,
        myEmployee: currentEmployee,
        leaveTypePolicies,
        currentYear,
      }),
    [allEmployees, currentEmployee, leaveTypePolicies, currentYear]
  );

  // Stored rows keep the leave-type name ("Annual Leave"), so match on the slug
  // exactly like the Leave module does instead of comparing raw strings.
  const matchesType = useCallback(
    (leaveType: string, type: string) => {
      const target = getLeaveTypeSlug(type);
      return getLeaveTypeSlug(leaveType) === target || leaveType === type;
    },
    []
  );

  const getUsedDays = useCallback(
    (_empId: string, type: string): number => {
      return requests
        .filter(
          (r) =>
            matchesType(r.leave_type, type) &&
            isConfirmedLeaveStatus(r.status) &&
            new Date(r.start_date).getFullYear() === currentYear
        )
        .reduce((sum, r) => sum + (r.days || 0), 0);
    },
    [requests, currentYear, matchesType]
  );

  const getPendingDays = useCallback(
    (_empId: string, type: string): number => {
      return requests
        .filter(
          (r) =>
            matchesType(r.leave_type, type) &&
            r.status === "pending" &&
            new Date(r.start_date).getFullYear() === currentYear
        )
        .reduce((sum, r) => sum + (r.days || 0), 0);
    },
    [requests, currentYear, matchesType]
  );

  // Carried days are only carried by annual leave.
  const carriedFor = useCallback(
    (empId: string, type: string): number =>
      getLeaveTypeSlug(type) === "annual" ? getCarriedForward?.(empId) ?? 0 : 0,
    [getCarriedForward]
  );

  const getLeaveTypeStats = useCallback(
    (empId: string, type: string): LeaveTypeBalanceStats => {
      const carriedForward = carriedFor(empId, type);
      const ent = (getEntitlement(empId, type) ?? 0) + carriedForward;
      const used = getUsedDays(empId, type);
      const pending = getPendingDays(empId, type);
      const available = Math.max(0, ent - used - pending);
      return {
        balance: ent,
        used,
        available,
        pending,
        carriedForward,
      };
    },
    [getEntitlement, getUsedDays, getPendingDays, carriedFor]
  );

  const totalApproved = useMemo(
    () => requests.filter((r) => isConfirmedLeaveStatus(r.status)).reduce((s, r) => s + r.days, 0),
    [requests]
  );

  const totalPending = useMemo(
    () => requests.filter((r) => r.status === "pending").length,
    [requests]
  );

  const annualEntitlement = currentEmployee
    ? (getEntitlement(currentEmployee.id, "annual") ?? 0) +
      carriedFor(currentEmployee.id, "annual")
    : 0;

  const vacationCommittedDays = useMemo(
    () =>
      requests
        .filter(
          (r) =>
            getLeaveTypeSlug(r.leave_type) === "annual" &&
            (isConfirmedLeaveStatus(r.status) || r.status === "pending") &&
            new Date(r.start_date).getFullYear() === currentYear
        )
        .reduce((s, r) => s + r.days, 0),
    [requests, currentYear]
  );

  const getLeaveBalance = useCallback(
    (employeeId: string, year: number = currentYear, type: string = "annual") =>
      createGetLeaveBalance({
        employees: allEmployees,
        myEmployee: currentEmployee,
        leaveTypePolicies,
        getLeaveTypeStats,
      })(employeeId, year, type),
    [allEmployees, currentEmployee, leaveTypePolicies, getLeaveTypeStats, currentYear]
  );

  // Prorated entitlement from the join date, minus approved + pending annual leave.
  const remainingDays = Math.max(0, annualEntitlement - vacationCommittedDays);

  return {
    getLeaveTypeStats,
    getLeaveBalance,
    stats: {
      remainingDays,
      totalRequests: requests.length,
      totalApproved,
      totalPending,
    },
  };
}
