import React from "react";
import type { LeaveTypeBalanceStats } from "../../types";

interface LeaveFormTypeBalancesProps {
  currentStats: LeaveTypeBalanceStats;
}

export function LeaveFormTypeBalances({
  currentStats,
}: LeaveFormTypeBalancesProps) {
  const stats = currentStats || { balance: 0, used: 0, available: 0 };

  const formatValue = (v: number | string | undefined | null) => {
    if (v === "No limit" || v === "Unlimited" || v === undefined || v === null) {
      return 0;
    }
    return v;
  };

  const balanceDisplay = formatValue(stats.balance);
  const usedDisplay = formatValue(stats.used);
  const availableDisplay = formatValue(stats.available);

  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs p-2.5 sm:p-3 my-1.5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
        {/* Total Leave Entitlement */}
        <div className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5 mb-0.5">
            <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
              {balanceDisplay}
            </span>
            <div className="w-6 h-6 rounded-full bg-blue-50 text-[#0284c7] dark:bg-blue-950/60 dark:text-blue-300 flex items-center justify-center text-xs shrink-0">
              <i className="ri-calendar-line" />
            </div>
          </div>
          <div className="text-[10px] sm:text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
            Total Leave Entitlement
          </div>
        </div>

        {/* Total Leave Used */}
        <div className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5 mb-0.5">
            <span className="text-sm sm:text-base font-bold text-amber-500 tracking-tight leading-tight">
              {usedDisplay}
            </span>
            <div className="w-6 h-6 rounded-full bg-amber-50 text-amber-500 dark:bg-amber-950/60 dark:text-amber-400 flex items-center justify-center text-xs shrink-0">
              <i className="ri-time-line" />
            </div>
          </div>
          <div className="text-[10px] sm:text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
            Total Leave Used
          </div>
        </div>

        {/* Total Leave Available */}
        <div className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5 mb-0.5">
            <span className="text-sm sm:text-base font-bold text-emerald-600 tracking-tight leading-tight">
              {availableDisplay}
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
}
