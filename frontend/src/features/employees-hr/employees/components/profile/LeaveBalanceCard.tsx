import { useEffect, useMemo, useState } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import type { Employee as LeaveEmployee, LeaveRequest, LeaveTypePolicy } from "@/features/leave-holidays";
import { usePersistedCarryForward } from "@/features/leave-holidays/leave/hooks/usePersistedCarryForward";
import { useSelfServiceLeaveBalances } from "@/features/self-service/hooks/leave/useSelfServiceLeaveBalances";
import type { Employee } from "../../types";

interface LeaveData {
  employeeId: string;
  requests: LeaveRequest[];
  policies: LeaveTypePolicy[];
}

/** Remaining annual leave, calculated the same way as Self-Service. Hidden if it cannot be loaded. */
export function LeaveBalanceCard({ employee }: Readonly<{ employee: Employee }>) {
  const $ui = useAppUiText();
  const [data, setData] = useState<LeaveData | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<LeaveRequest[]>(`/leaves?employeeId=${encodeURIComponent(employee.id)}`),
      api.get<LeaveTypePolicy[]>("/reference/leave-type-policies"),
    ])
      .then(([requests, policies]) => {
        if (active) setData({ employeeId: employee.id, requests: requests || [], policies: policies || [] });
      })
      .catch(() => {
        if (active) setData(null);
      });
    return () => {
      active = false;
    };
  }, [employee.id]);

  // The leave module's employee type does not accept null for these fields.
  const leaveEmployee = useMemo<LeaveEmployee>(
    () => ({
      ...employee,
      role: employee.role ?? "",
      department: employee.department ?? "",
      annual_leave_days: employee.annual_leave_days ?? undefined,
      branch_id: employee.branch_id ?? undefined,
      email: employee.email ?? undefined,
    }),
    [employee]
  );
  const employees = useMemo(() => [leaveEmployee], [leaveEmployee]);
  const carryForward = usePersistedCarryForward(new Date().getFullYear(), [employee.id]);
  const { stats } = useSelfServiceLeaveBalances({
    requests: data?.requests ?? [],
    allEmployees: employees,
    currentEmployee: leaveEmployee,
    leaveTypePolicies: data?.policies ?? [],
    getCarriedForward: carryForward.getCarried,
  });

  if (data?.employeeId !== employee.id || !carryForward.loaded) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-5">
      <span className="text-[13px] text-muted-foreground">{$ui("Annual leave balance")}</span>
      <span className="text-base font-semibold text-foreground">
        {$ui("{{value0}} days", { value0: Math.round(stats.remainingDays * 10) / 10 })}
      </span>
    </div>
  );
}
