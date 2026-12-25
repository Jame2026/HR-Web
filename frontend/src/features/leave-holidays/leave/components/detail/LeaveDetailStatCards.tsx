import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useState } from "react";
import { fetchEmployeeById } from "@/features/employees-hr";
import { api } from "@/shared/lib/apiClient";
import type { LeaveRequest, LeaveTypeBalanceStats } from "../../types";
import {
  getLeaveTypeSlug,
  getStoredLeaveTypes,
  isLeaveTypeOpenToGender,
  resolveAnnualAllowance,
  resolveLeaveTypePolicyConfig,
} from "../../services/leaveSettingsService";
import { isConfirmedLeaveStatus } from "../../utils/leaveDisplayUtils";
import {
  calculateAnnualLeaveFromJoinDate,
  isContractAllowedAL,
} from "../../utils/annualLeaveProrateUtils";
import { LeaveBalanceHeroCard, LeaveBalanceStatTiles } from "./LeaveBalanceSummary";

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
          const annualPolicy = resolveLeaveTypePolicyConfig(
            getStoredLeaveTypes().find((item) => getLeaveTypeSlug(item) === "annual") ?? { code: "AL" }
          );
          if (
            emp?.contract_type &&
            !isContractAllowedAL(
              emp.contract_type,
              annualPolicy.excluded_entitlement_contract_types,
              annualPolicy.eligible_entitlement_contract_types
            )
          ) {
            totalEntitlement = 0;
          } else {
            const dateStr = emp?.start_date || emp?.join_date;
            if (dateStr) {
              const joinDate = new Date(dateStr);
              if (!isNaN(joinDate.getTime())) {
                totalEntitlement = calculateAnnualLeaveFromJoinDate(
                  joinDate,
                  currentYear,
                  resolveAnnualAllowance(annualPolicy, emp?.annual_leave_days),
                  annualPolicy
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
          totalEntitlement = isLeaveTypeOpenToGender("maternity", emp?.gender) ? 90 : 0;
        } else if (targetSlug === "paternity") {
          totalEntitlement = isLeaveTypeOpenToGender("paternity", emp?.gender) ? 3 : 0;
        } else if (targetSlug === "unpaid") {
          totalEntitlement = 0;
        }

        const totalUsed = (allReqs || [])
          .filter(
            (r) =>
              isConfirmedLeaveStatus(r.status) &&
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
  const entitlementDays = Number(displayStats.entitlement) || 0;
  const availableDays = Number(displayStats.available) || 0;
  const usedDays = Number(displayStats.used) || 0;

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Phone summary: compact donut card instead of three full-width banners. */}
      <div className="sm:hidden">
        <LeaveBalanceHeroCard
          typeLabel={typeLabel}
          year={year}
          entitlement={entitlementDays}
          used={usedDays}
          available={availableDays}
        />
      </div>

      {/* Phone stat row. */}
      <div className="sm:hidden">
        <LeaveBalanceStatTiles
          entitlement={entitlementDays}
          used={usedDays}
          available={availableDays}
        />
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
