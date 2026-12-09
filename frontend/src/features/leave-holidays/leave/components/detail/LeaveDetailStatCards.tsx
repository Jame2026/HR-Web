import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useState } from "react";
import { fetchEmployeeById } from "@/features/employees-hr";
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
  const $ui = useAppUiText();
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

        const available = totalEntitlement - totalUsed;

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

  const cards = [
    {
      label: $ui("Total Leave Entitlement"),
      value: displayStats.entitlement,
      className: "bg-[#ed5b63]",
    },
    {
      label: $ui("Total Leave Used"),
      value: displayStats.used,
      className: "bg-[#8d43ad]",
    },
    {
      label: $ui("Total Leave Available"),
      value: displayStats.available,
      className: "bg-[#32b5c6]",
    },
  ];

  const requestedYear = new Date(request.start_date).getFullYear();
  const year = Number.isNaN(requestedYear) ? new Date().getFullYear() : requestedYear;
  const typeLabel = String(request.leave_type || "").trim();
  const totalDays = Number(displayStats.entitlement) || 0;
  const availableDays = Number(displayStats.available) || 0;
  const usedDays = Number(displayStats.used) || 0;
  const leftShare = totalDays > 0 ? Math.min(1, Math.max(0, availableDays / totalDays)) : 0;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;

  const miniCards = [
    {
      label: $ui("Total Leave Entitlement"),
      value: displayStats.entitlement,
      icon: "ri-calendar-line",
      tone: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
    },
    {
      label: $ui("Total Leave Used"),
      value: displayStats.used,
      icon: "ri-checkbox-circle-line",
      tone: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
    },
    {
      label: $ui("Total Leave Available"),
      value: displayStats.available,
      icon: "ri-time-line",
      tone: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
    },
  ];

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Phone summary: compact donut card instead of three full-width banners. */}
      <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#1E3FAE] via-[#1F5FD6] to-[#2B86E8] p-4 text-white shadow-lg shadow-blue-900/20 sm:hidden">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <svg viewBox="0 0 96 96" className="size-24 -rotate-90" aria-hidden="true">
              <circle cx="48" cy="48" r={radius} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="9" />
              {usedDays > 0 ? (
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={`${circumference * (1 - leftShare)} ${circumference}`}
                />
              ) : null}
              <circle
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke="#7dd3fc"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${circumference * leftShare} ${circumference}`}
              />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <div className="text-2xl font-extrabold leading-none">{availableDays}</div>
                <div className="mt-0.5 text-[9px] font-medium text-white/75">
                  {$ui("of")} {totalDays} {$ui("days")}
                </div>
              </div>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-white/70">
              {typeLabel}
              {typeLabel ? " · " : ""}
              {year}
            </p>
            <p className="mt-1 text-xl font-extrabold leading-tight">
              {availableDays} <span className="text-sm font-semibold text-white/90">{$ui("days left")}</span>
            </p>
            <p className="mt-0.5 text-[11.5px] text-white/80">
              {usedDays} {$ui("used")}
            </p>
            <div className="mt-2 flex items-center gap-3 text-[10.5px] font-medium text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-[#7dd3fc]" />
                {$ui("Left")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-[#fbbf24]" />
                {$ui("used")}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Phone stat row. */}
      <div className="grid grid-cols-3 gap-2.5 sm:hidden">
        {miniCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <span className={`inline-flex size-6 items-center justify-center rounded-md ${card.tone}`}>
              <i className={`${card.icon} text-[13px]`} aria-hidden="true" />
            </span>
            <div className="mt-1.5 text-xl font-bold leading-none text-slate-900 dark:text-slate-100">
              {card.value}
            </div>
            <div className="mt-1 text-[10px] font-medium leading-tight text-slate-500 dark:text-slate-400">
              {card.label}
            </div>
          </div>
        ))}
      </div>

      {/* Tablet/desktop stat cards. */}
      <div className="hidden grid-cols-1 gap-4 sm:grid sm:grid-cols-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className={`relative flex h-24 flex-col items-end justify-center overflow-hidden rounded-sm px-5 text-white shadow-2xs ${card.className}`}
          >
            <div aria-hidden="true" className="absolute -left-5 top-7 h-20 w-20 rounded-full bg-white/10" />
            <div aria-hidden="true" className="absolute left-5 top-12 h-16 w-16 rounded-full bg-white/10" />
            <div aria-hidden="true" className="absolute left-12 top-16 h-12 w-12 rounded-full bg-white/10" />
            <span className="relative text-3xl font-light leading-none">{card.value}</span>
            <span className="relative mt-2 text-right text-xs text-white/90">{card.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
});
