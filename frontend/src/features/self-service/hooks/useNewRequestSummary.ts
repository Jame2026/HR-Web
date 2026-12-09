import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth";
import { api } from "@/shared/lib/apiClient";
import {
  getLeaveTypeSlug,
  normalizeLeaveRequest,
  resolveEmployeeEntitlement,
  type Employee,
  type LeaveTypePolicy,
} from "@/features/leave-holidays";
import {
  getCurrentUserEmployee,
  getSynchronousCurrentUserEmployee,
} from "@/services/currentUserEmployee";

const CURRENT_YEAR = new Date().getFullYear();

interface NewRequestSummary {
  isLoading: boolean;
  annualLeaveBalance: number;
  pendingCount: number;
}

/**
 * Live figures for the New Request hub: the employee's available annual leave
 * (same proration resolver as the Leave module) and their pending request count.
 */
export function useNewRequestSummary(): NewRequestSummary {
  const { user, loading: authLoading } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [annualLeaveBalance, setAnnualLeaveBalance] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (authLoading) return;

    const email = user?.email;
    if (!email) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const cached = getSynchronousCurrentUserEmployee(email);
        const employee = (cached ??
          (await getCurrentUserEmployee(email))) as unknown as Employee | null;
        if (!employee?.id) return;

        const [rows, policies] = await Promise.all([
          api.get<any[]>(`/leaves?employeeId=${encodeURIComponent(employee.id)}`),
          api
            .get<LeaveTypePolicy[]>("/reference/leave-type-policies")
            .catch(() => [] as LeaveTypePolicy[]),
        ]);

        if (cancelled) return;

        const requests = (rows || []).map((row) => normalizeLeaveRequest(row));
        const annualRequests = requests.filter(
          (request) =>
            getLeaveTypeSlug(request.leave_type) === "annual" &&
            new Date(request.start_date).getFullYear() === CURRENT_YEAR
        );
        const daysWithStatus = (status: string) =>
          annualRequests
            .filter((request) => request.status === status)
            .reduce((sum, request) => sum + (request.days || 0), 0);

        const entitlement =
          resolveEmployeeEntitlement({
            employeeId: employee.id,
            type: "annual",
            employees: [employee],
            myEmployee: employee,
            leaveTypePolicies: policies || [],
            currentYear: CURRENT_YEAR,
          }) ?? 0;

        const available = entitlement - daysWithStatus("approved") - daysWithStatus("pending");
        setAnnualLeaveBalance(Math.max(0, Math.round(available * 10) / 10));
        setPendingCount(requests.filter((request) => request.status === "pending").length);
      } catch (error) {
        console.error("Failed to load new request summary:", error);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.email, authLoading]);

  return { isLoading, annualLeaveBalance, pendingCount };
}
