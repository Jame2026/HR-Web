import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { getCurrentUserEmployee } from "@/services/currentUserEmployee";
import { normalizeLeaveRequest } from "../../leave/utils/leaveRequestUtils";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useBranchScope } from "@/context/BranchContext";
import type { LeaveRequest, Employee } from "../types";

export function normalizeLeave(l: LeaveRequest): LeaveRequest {
  const isCancelled =
    l.status === "cancelled" ||
    (l.status === "rejected" &&
      (l.reason?.startsWith("[Cancelled") ||
        l.reason?.includes("[Cancelled by employee]") ||
        l.reason?.includes("(Cancelled:")));
  return isCancelled ? { ...l, status: "cancelled" } : l;
}

export function useLeaveCalendarData() {
  const { user } = useAuth();
  const { role, isAdmin, loading: permsLoading } = usePermissions();
  const { isSuperAdmin, isBranchAdmin, effectiveBranchId, userBranchId, userBranchName, targetBranch, isPartnerBranchBlocked } = useBranchScope();

  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [myEmployee, setMyEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);

  const canViewAll = (isAdmin || (!isBranchAdmin && !!role?.leave_view_all_employees)) && !isPartnerBranchBlocked;
  const canViewOwnBranch = !canViewAll && (isBranchAdmin || !!role?.leave_view_own_branch) && !isPartnerBranchBlocked;
  const canManage = canViewAll || canViewOwnBranch;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (!user?.email || isPartnerBranchBlocked || !targetBranch) {
        setLeaves([]);
        setEmployees([]);
        setLoading(false);
        return;
      }

      const me = (await getCurrentUserEmployee(user.email)) as unknown as Employee | null;
      const myEmp: Employee | null = me;
      setMyEmployee(me);

      if (canViewAll || canViewOwnBranch) {
        // Both endpoints apply the server-side leave scope (global, own branch, or own + reports).
        const branchQuery = `branchId=${encodeURIComponent(targetBranch)}`;
        const [team, rawLeaves] = await Promise.all([
          api.get<{ employees: Employee[] }>(`/leaves/team?${branchQuery}`),
          api.get<any[]>(`/leaves?${branchQuery}`),
        ]);
        const empRes = { data: team.employees.filter((e: any) => e.branch_id === targetBranch) };
        const leaveRes = { data: rawLeaves.map((x: any) => normalizeLeaveRequest(x)) };

        const empList = empRes.data || [];
        const empIds = new Set(empList.map((e: any) => e.id));
        const filteredLeaves = (leaveRes.data || []).filter(
          (l: any) => empIds.has(l.employee_id) || l.employees?.branch_id === targetBranch
        );

        setEmployees(empList);
        setLeaves(filteredLeaves.map((x: any) => normalizeLeave({
          ...x,
          employees: Array.isArray(x.employees) ? x.employees[0] : x.employees || null
        })));
      } else if (myEmp && myEmp.branch_id === targetBranch) {
        setEmployees([myEmp]);
        const rawLeaves = (await api.get<any[]>(`/leaves?employeeId=${encodeURIComponent(myEmp.id)}`)).map((x: any) => normalizeLeaveRequest(x));
        setLeaves(rawLeaves.map((x: any) => normalizeLeave({
          ...x,
          employees: Array.isArray(x.employees) ? x.employees[0] : x.employees || null
        })));
      } else {
        setEmployees([]);
        setLeaves([]);
      }
    } catch (err) {
      console.error("Error loading leave calendar data:", err);
    } finally {
      setLoading(false);
    }
  }, [user?.email, canViewAll, canViewOwnBranch, isPartnerBranchBlocked, targetBranch]);

  useEffect(() => {
    if (!permsLoading) {
      loadData();
    }

    // Poll instead of subscribing to Supabase Realtime.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") loadData();
    }, 60_000);

    return () => window.clearInterval(timer);
  }, [permsLoading, loadData]);

  return {
    user,
    role,
    isAdmin,
    isSuperAdmin,
    isPartnerBranchBlocked,
    userBranchId,
    userBranchName,
    targetBranch,
    canViewAll,
    canViewOwnBranch,
    canManage,
    leaves,
    setLeaves,
    employees,
    myEmployee,
    loading,
    loadData,
  };
}
