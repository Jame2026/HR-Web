import { memo, useEffect, useState } from "react";
import { fetchEmployeeById } from "@/features/workforce/employees/services/employeeLookup";
import { api } from "@/shared/lib/apiClient";
import type { LeaveRequest, LeaveTypeBalanceStats } from "../../types";
import { getLeaveTypeSlug } from "../../services/leaveSettingsService";
import { calculateJoinMonthProrateAL, isContractAllowedAL } from "../../utils/annualLeaveProrateUtils";

interface LeaveDetailStatCardsProps {
  request: LeaveRequest;
  getLeaveTypeStats?: (empId: string, type: string) => LeaveTypeBalanceStats;
}

export const LeaveDetailStatCards = memo(function LeaveDetailStatCards({
  request,
  getLeaveTypeStats,
}: LeaveDetailStatCardsProps) {
  const dynamicStats = getLeaveTypeStats?.(request.employee_id, request.leave_type);

  const [stats, setStats] = useState<{
    entitlement: number | string;
    used: number;
    available: number | string;
  }>({
    entitlement: dynamicStats?.balance ?? 0,
    used: dynamicStats?.used ?? 0,
    available: dynamicStats?.available ?? 0,
  });

  useEffect(() => {
    if (getLeaveTypeStats) {
      const live = getLeaveTypeStats(request.employee_id, request.leave_type);
      setStats({
        entitlement: live.balance,
        used: live.used,
        available: live.available,
      });
      return;
    }

    let isMounted = true;
    async function loadEmployeeLeaveStats() {
      try {
        const emp = await fetchEmployeeById(request.employee_id);

        // Scoped on the server: own requests, reports, or branch/global leave access.
        const allReqs = (await api.get<any[]>(`/leaves?employeeId=${encodeURIComponent(request.employee_id)}`).catch(() => [])).map((x) => ({
          ...x,
          start_date: typeof x.start_date === "string" ? x.start_date.slice(0, 10) : x.start_date,
        }));

        if (!isMounted) return;

        const currentYear = new Date().getFullYear();
        const targetSlug = getLeaveTypeSlug(request.leave_type);

        let totalEntitlement: number | string = 18;
        if (targetSlug === "annual") {
          if (emp?.contract_type && !isContractAllowedAL(emp.contract_type)) {
            totalEntitlement = 0;
          } else {
            const dateStr = emp?.start_date || emp?.join_date;
            if (dateStr) {
              const joinDate = new Date(dateStr);
              if (!isNaN(joinDate.getTime())) {
                if (joinDate.getFullYear() === currentYear) {
                  const startMonthProrate = calculateJoinMonthProrateAL(joinDate);
                  const remainingMonths = 12 - (joinDate.getMonth() + 1);
                  totalEntitlement = Math.min(18, Math.round((startMonthProrate + remainingMonths * 1.5) * 10) / 10);
                } else {
                  const today = new Date();
                  let completedYears = today.getFullYear() - joinDate.getFullYear();
                  const m = today.getMonth() - joinDate.getMonth();
                  if (m < 0 || (m === 0 && today.getDate() < joinDate.getDate())) {
                    completedYears = Math.max(0, completedYears - 1);
                  }
                  const seniorityDays = Math.floor(Math.max(0, completedYears) / 3);
                  const baseDays = emp?.annual_leave_days && emp.annual_leave_days > 0 ? emp.annual_leave_days : 18;
                  totalEntitlement = baseDays + seniorityDays;
                }
              }
            } else {
              totalEntitlement = emp?.annual_leave_days ?? 18;
            }
          }
        } else if (targetSlug === "sick") {
          totalEntitlement = 30;
        } else if (targetSlug === "special") {
          totalEntitlement = 7;
        } else if (targetSlug === "maternity") {
          totalEntitlement = emp?.gender?.toLowerCase() === "male" ? 0 : 90;
        } else if (targetSlug === "paternity") {
          totalEntitlement = emp?.gender?.toLowerCase() === "female" ? 0 : 3;
        } else if (targetSlug === "unpaid") {
          totalEntitlement = "No limit";
        }

        const totalUsed = (allReqs || [])
          .filter(
            (r) =>
              r.status === "approved" &&
              (getLeaveTypeSlug(r.leave_type) === targetSlug || r.leave_type === request.leave_type) &&
              new Date(r.start_date).getFullYear() === currentYear
          )
          .reduce((sum, r) => sum + (Number(r.days) || 0), 0);

        const available =
          typeof totalEntitlement === "number"
            ? Math.max(0, totalEntitlement - totalUsed)
            : totalEntitlement === "No limit"
            ? "Unlimited"
            : 0;

        setStats({
          entitlement: totalEntitlement,
          used: totalUsed,
          available: available,
        });
      } catch {
        // fallback to standard display
      }
    }

    if (request.employee_id) {
      loadEmployeeLeaveStats();
    }
    return () => {
      isMounted = false;
    };
  }, [request.employee_id, request.leave_type, request.status, request.days, getLeaveTypeStats]);

  const displayStats = dynamicStats
    ? {
        entitlement: dynamicStats.balance,
        used: dynamicStats.used,
        available: dynamicStats.available,
      }
    : stats;

  return (
    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs p-3.5 sm:p-4 my-2">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-6">
        {/* Total Leave Entitlement */}
        <div className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight leading-none">
              {displayStats.entitlement}
            </span>
            <div className="w-8 h-8 rounded-full bg-blue-50 text-[#0284c7] dark:bg-blue-950/60 dark:text-blue-300 flex items-center justify-center text-sm shrink-0">
              <i className="ri-calendar-line" />
            </div>
          </div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Leave Entitlement
          </div>
        </div>

        {/* Total Leave Used */}
        <div className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xl sm:text-2xl font-bold text-amber-500 tracking-tight leading-none">
              {displayStats.used}
            </span>
            <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-500 dark:bg-amber-950/60 dark:text-amber-400 flex items-center justify-center text-sm shrink-0">
              <i className="ri-time-line" />
            </div>
          </div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Leave Used
          </div>
        </div>

        {/* Total Leave Available */}
        <div className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xl sm:text-2xl font-bold text-emerald-600 tracking-tight leading-none">
              {displayStats.available}
            </span>
            <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-400 flex items-center justify-center text-sm shrink-0">
              <i className="ri-checkbox-circle-line" />
            </div>
          </div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Leave Available
          </div>
        </div>
      </div>
    </div>
  );
});

