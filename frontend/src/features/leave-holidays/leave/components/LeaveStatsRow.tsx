import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveStats } from "../types";

interface LeaveStatsRowProps {
  stats: LeaveStats;
  onSelectTab: (tab: "requests" | "balances" | "calendar") => void;
  onFilterStatus: (status: string) => void;
  isSuperAdmin?: boolean;
}

export const LeaveStatsRow = memo(function LeaveStatsRow({
  stats,
  onSelectTab,
  onFilterStatus,
  isSuperAdmin = false,
}: LeaveStatsRowProps) {
  const $ui = useAppUiText();
  return (
    <div className={`grid gap-1.5 sm:gap-2.5 ${isSuperAdmin ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-1 sm:grid-cols-3"}`}>
      {/* My Annual Leave Balance (Superadmin only) */}
      {isSuperAdmin && (
        <div
          onClick={() => onSelectTab("balances")}
          className="bg-white border border-border rounded-xl p-2 sm:p-2.5 shadow-2xs hover:shadow-xs hover:border-input transition-all cursor-pointer flex flex-col justify-between min-h-[58px]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[9px] sm:text-[10px] font-bold text-muted-foreground uppercase tracking-tight truncate">{$ui("Leave Balance")}</span>
            <i className="ri-calendar-check-line text-muted-foreground text-[11px] shrink-0" />
          </div>
          <div className="mt-1">
            <p className="text-sm sm:text-base font-black text-foreground tracking-tight leading-none">
              {stats.myAnnualRemaining}
              <span className="text-[10px] font-normal text-muted-foreground ml-0.5">/ {stats.myAnnualEntitlement}d</span>
            </p>
            <p className="text-[9px] text-muted-foreground mt-0.5 font-medium truncate">
              <span>{stats.myAnnualUsed}{" "}{$ui("used")}</span>
              <span className="mx-0.5 text-slate-300">{$ui("&bull;")}</span>
              <span>{stats.myAnnualPending}{" "}{$ui("pending")}</span>
            </p>
          </div>
        </div>
      )}

      {/* On Leave Today */}
      <div
        onClick={() => onSelectTab("calendar")}
        className="bg-white border border-border rounded-xl p-2 sm:p-2.5 shadow-2xs hover:shadow-xs hover:border-input transition-all cursor-pointer flex flex-col justify-between min-h-[58px]"
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[9px] sm:text-[10px] font-bold text-muted-foreground uppercase tracking-tight truncate">{$ui("On Leave Today")}</span>
          <i className="ri-user-unfollow-line text-muted-foreground text-[11px] shrink-0" />
        </div>
        <div className="mt-1">
          <p className="text-sm sm:text-base font-black text-foreground tracking-tight leading-none">{stats.onLeaveToday}</p>
          <p className="text-[9px] text-muted-foreground mt-0.5 font-medium truncate">{$ui("Employees out today")}</p>
        </div>
      </div>

      {/* Pending Approvals */}
      <div
        onClick={() => {
          onSelectTab("requests");
          onFilterStatus("pending");
        }}
        className="bg-white border border-border rounded-xl p-2 sm:p-2.5 shadow-2xs hover:shadow-xs hover:border-input transition-all cursor-pointer flex flex-col justify-between min-h-[58px]"
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[9px] sm:text-[10px] font-bold text-muted-foreground uppercase tracking-tight truncate">{$ui("Pending Review")}</span>
          <i className="ri-time-line text-amber-500 text-[11px] shrink-0" />
        </div>
        <div className="mt-1">
          <p className="text-sm sm:text-base font-black text-foreground tracking-tight leading-none">{stats.pending}</p>
          <p className="text-[9px] text-amber-600 mt-0.5 font-medium truncate">{$ui("Awaiting action")}</p>
        </div>
      </div>

      {/* Approved Leave Total */}
      <div
        onClick={() => {
          onSelectTab("requests");
          onFilterStatus("approved");
        }}
        className="bg-white border border-border rounded-xl p-2 sm:p-2.5 shadow-2xs hover:shadow-xs hover:border-input transition-all cursor-pointer flex flex-col justify-between min-h-[58px]"
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[9px] sm:text-[10px] font-bold text-muted-foreground uppercase tracking-tight truncate">{$ui("Total Approved")}</span>
          <i className="ri-checkbox-circle-line text-muted-foreground text-[11px] shrink-0" />
        </div>
        <div className="mt-1">
          <p className="text-sm sm:text-base font-black text-foreground tracking-tight leading-none">
            {stats.approved}
            <span className="text-[10px] font-normal text-muted-foreground ml-0.5">({stats.totalApprovedDays}d)</span>
          </p>
          <p className="text-[9px] text-muted-foreground mt-0.5 font-medium truncate">{$ui("Approved this period")}</p>
        </div>
      </div>
    </div>
  );
});
