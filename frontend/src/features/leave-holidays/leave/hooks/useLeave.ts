import { useState, useEffect, useCallback } from "react";
import { useLeaveData } from "./useLeaveData";
import { useLeaveBalances } from "./useLeaveBalances";
import { useLeaveFilters } from "./useLeaveFilters";
import { useLeaveMutations } from "./useLeaveMutations";
import { useLeaveCalendar } from "./useLeaveCalendar";
import { useLeaveScopeFilter } from "./useLeaveScopeFilter";
import type { LeaveRequestScope } from "../types/scope";
import { useHolidays } from "@/features/leave-holidays/holidays/hooks/useHolidays";

export function useLeave() {
  const [toast, setToast] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 3500);
      return () => clearTimeout(t);
    }
  }, [toast]);

  // 1. Data hook
  const data = useLeaveData();
  const actorName =
    (data.user?.user_metadata?.display_name as string) || data.user?.email || "Unknown";
  const actorRole = data.role?.name || "Unknown";

  // 2. Balances hook
  const balances = useLeaveBalances({
    requests: data.requests,
    calendarRequests: data.calendarRequests,
    employees: data.employees,
    myEmployee: data.myEmployee,
    leaveTypePolicies: data.leaveTypePolicies,
  });

  const hasRoleApprovalAccess = Boolean(data.role?.leave_approve || data.role?.is_admin || data.isHrReviewer);

  // 3. Mutations hook
  const mutations = useLeaveMutations({
    requests: data.requests,
    employees: data.employees,
    myEmployee: data.myEmployee,
    actorName,
    actorRole,
    canApproveLeave: data.canApproveLeave,
    isAdmin: data.isAdmin,
    isSuperAdmin: data.isSuperAdmin,
    isBranchAdmin: data.isBranchAdmin,
    hasRoleApprovalAccess,
    hasManagerEndorseAccess: !!data.role?.leave_manager_endorse,
    hasBuAdminEndorseAccess: !!data.role?.leave_bu_admin_endorse,
    isHrReviewer: data.isHrReviewer,
    getRemaining: balances.getRemaining,
    loadData: data.loadData,
    setToast,
  });

  // 4. Scope filter hook (My Requests vs To Review vs Team Requests)
  const hasSubordinates = data.employees.some(
    (e) =>
      (e.reports_to === data.myEmployee?.id ||
        (e as any).line_manager === data.myEmployee?.id ||
        (e as any).head_of_department_id === data.myEmployee?.id) &&
      e.id !== data.myEmployee?.id
  );
  const scope = useLeaveScopeFilter({
    requests: data.requests,
    myEmployeeId: data.myEmployee?.id || "",
    myDepartment: data.myEmployee?.department || "",
    actorRole,
    isSuperAdmin: data.isSuperAdmin,
    isBranchAdmin: data.isBranchAdmin,
    hasRoleApprovalAccess,
    hasManagerEndorseAccess: !!data.role?.leave_manager_endorse,
    hasBuAdminEndorseAccess: !!data.role?.leave_bu_admin_endorse,
    canViewAll: data.canViewAll,
    canViewOwnBranch: data.canViewOwnBranch,
    canApproveLeave: data.canApproveLeave,
    hasSubordinates,
    isHrReviewer: data.isHrReviewer,
  });

  // 5. Filters hook (filters & paginates requests for the active scope)
  const filters = useLeaveFilters(scope.scopeFilteredRequests, data.employees, mutations.setInspectRequest);

  const handleSelectScope = useCallback(
    (newScope: LeaveRequestScope) => {
      scope.setActiveScope(newScope);
      filters.setPage(1);
    },
    [scope, filters]
  );

  // 6. Holidays hook
  const holidaysState = useHolidays(data.targetBranch);

  // 7. Calendar hook
  const calendar = useLeaveCalendar({
    calendarRequests: data.calendarRequests,
    holidays: holidaysState.holidays,
  });

  return {
    actorName,
    actorRole,
    toast,
    setToast,
    holidays: holidaysState.holidays,
    holidaysState,
    activeScope: scope.activeScope,
    onSelectScope: handleSelectScope,
    scopeCounts: scope.counts,
    canViewOtherRequests: scope.canViewOtherRequests,
    canReviewAnyRequest: scope.canReviewAnyRequest,
    hasRoleApprovalAccess,
    ...data,
    ...balances,
    ...filters,
    ...mutations,
    ...calendar,
  };
}
