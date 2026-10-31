import { memo, useEffect, useState } from "react";
import { fetchEmployeeById } from "@/features/workforce/employees/services/employeeLookup";
import { api } from "@/shared/lib/apiClient";
import type { LeaveRequest, LeaveTypeBalanceStats } from "../../types";
import { getLeaveTypeSlug } from "../../services/leaveSettingsService";
import {
  calculateAnnualLeaveFromJoinDate,
  isContractAllowedAL,
} from "../../utils/annualLeaveProrateUtils";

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

        let totalEntitlement: number = 18;
        if (targetSlug === "annual") {
          if (emp?.contract_type && !isContractAllowedAL(emp.contract_type)) {
            totalEntitlement = 0;
          } else {
            const dateStr = emp?.start_date || emp?.join_date;
            if (dateStr) {
              const joinDate = new Date(dateStr);
              if (!isNaN(joinDate.getTime())) {
                const baseDays =
                  emp?.annual_leave_days && emp.annual_leave_days > 0
                    ? emp.annual_leave_days
                    : 18;
                totalEntitlement = calculateAnnualLeaveFromJoinDate(
                  joinDate,
                  currentYear,
                  baseDays
                );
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
          totalEntitlement = 0;
        }

        const totalUsed = (allReqs || [])
          .filter(
            (r) =>
              r.status === "approved" &&
              (getLeaveTypeSlug(r.leave_type) === targetSlug ||
                r.leave_type === request.leave_type) &&
              new Date(r.start_date).getFullYear() === currentYear
          )
          .reduce((sum, r) => sum + (Number(r.days) || 0), 0);

        const available = Math.max(0, totalEntitlement - totalUsed);

        setStats({
          entitlement: totalEntitlement,
          used: totalUsed,
          available: available,
        });
      } catch {
        // fallback
      }
    }

    if (request.employee_id) {
      loadEmployeeLeaveStats();
    }
    return () => {
      isMounted = false;
    };
  }, [
    request.employee_id,
    request.leave_type,
    request.status,
    request.days,
    getLeaveTypeStats,
  ]);

  const formatStatValue = (val: number | string | undefined | null) => {
    if (val === "No limit" || val === "Unlimited" || val === undefined || val === null) {
      return 0;
    }
    return val;
  };

  const rawStats = dynamicStats || stats;
  const displayStats = {
    // dynamicStats uses `balance`, the local state uses `entitlement`.
    entitlement: formatStatValue("balance" in rawStats ? rawStats.balance : rawStats.entitlement),
    used: formatStatValue(rawStats.used),
    available: formatStatValue(rawStats.available),
  };

  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs p-2.5 sm:p-3 my-1.5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
        <div className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5 mb-0.5">
            <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
              {displayStats.entitlement}
            </span>
            <div className="w-6 h-6 rounded-full bg-blue-50 text-[#0284c7] dark:bg-blue-950/60 dark:text-blue-300 flex items-center justify-center text-xs shrink-0">
              <i className="ri-calendar-line" />
            </div>
          </div>
          <div className="text-[10px] sm:text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
            Total Leave Entitlement
          </div>
        </div>

        <div className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5 mb-0.5">
            <span className="text-sm sm:text-base font-bold text-amber-500 tracking-tight leading-tight">
              {displayStats.used}
            </span>
            <div className="w-6 h-6 rounded-full bg-amber-50 text-amber-500 dark:bg-amber-950/60 dark:text-amber-400 flex items-center justify-center text-xs shrink-0">
              <i className="ri-time-line" />
            </div>
          </div>
          <div className="text-[10px] sm:text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
            Total Leave Used
          </div>
        </div>

        <div className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5 mb-0.5">
            <span className="text-sm sm:text-base font-bold text-emerald-600 tracking-tight leading-tight">
              {displayStats.available}
            </span>
            <div className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-400 flex items-center justify-center text-xs shrink-0">
              <i className="ri-checkbox-circle-line" />
            </div>
          </div>
          <div className="text-[10px] sm:text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
            Total Leave Available
          </div>
        </div>
      </div>
    </div>
  );
});
