import { useState, useEffect } from "react";
import { useLeaveData } from "./useLeaveData";
import { useLeaveBalances } from "./useLeaveBalances";
import { useLeaveEntitlementRules } from "./useLeaveEntitlementRules";
import { usePersistedCarryForward } from "./usePersistedCarryForward";
import { useLeaveFilters } from "./useLeaveFilters";
import { useLeaveMutations } from "./useLeaveMutations";
import { useHolidays } from "@/features/leave-holidays/holidays/hooks/useHolidays";

export function useLeave() {
  const [toast, setToast] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  useEffect(() => {
    if (toast) {
      const durationMs = toast.type === "error" ? 5000 : 3500;
      const t = setTimeout(() => setToast(null), durationMs);
      return () => clearTimeout(t);
    }
  }, [toast]);

  // 1. Data hook
  const data = useLeaveData();
  const actorName =
    (data.user?.user_metadata?.display_name as string) || data.user?.email || "Unknown";
  const actorRole = data.role?.name || "Unknown";

  // 2. Balances hook. Carried days come from the year-end rollover record rather than
  // being recomputed from last year's requests on every render.
  const carryForward = usePersistedCarryForward(
    new Date().getFullYear(),
    data.employees.map((employee) => employee.id)
  );
  const entitlementRules = useLeaveEntitlementRules();
  const balances = useLeaveBalances({
    requests: data.requests,
    calendarRequests: data.calendarRequests,
    employees: data.employees,
    myEmployee: data.myEmployee,
    leaveTypePolicies: data.leaveTypePolicies,
    getCarriedForward: carryForward.getCarried,
    entitlementRules,
  });

  const hasRoleApprovalAccess = Boolean(data.role?.leave_approve || data.role?.is_admin || data.isHrReviewer);

  // 3. Mutations hook
  const mutations = useLeaveMutations({
    requests: data.requests,
    setRequests: data.setRequests,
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
    leaveTypePolicies: data.leaveTypePolicies,
    getRemaining: balances.getRemaining,
    loadData: data.loadData,
    setToast,
  });

  // 4. Filters hook (filters & paginates all authorized requests in one list)
  const filters = useLeaveFilters(data.requests, data.employees, mutations.setInspectRequest);

  // 5. Holidays hook
  const holidaysState = useHolidays(data.targetBranch);

  return {
    actorName,
    actorRole,
    toast,
    setToast,
    holidays: holidaysState.holidays,
    holidaysState,
    hasRoleApprovalAccess,
    ...data,
    ...balances,
    ...filters,
    ...mutations,
  };
}
