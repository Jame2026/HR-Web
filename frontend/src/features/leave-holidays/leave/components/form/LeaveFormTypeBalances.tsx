import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { LeaveTypeBalanceStats } from "../../types";

interface LeaveFormTypeBalancesProps {
  currentStats: LeaveTypeBalanceStats;
  /** Leave type name, used for the card heading (e.g. "Annual Leave Summary"). */
  leaveTypeLabel?: string;
}

export function LeaveFormTypeBalances({
  currentStats,
  leaveTypeLabel,
}: LeaveFormTypeBalancesProps) {
  const $ui = useAppUiText();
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

  const rows = [
    {
      key: "entitlement",
      value: balanceDisplay,
      label: $ui("Total Leave Entitlement"),
      icon: "ri-calendar-2-line",
      iconClass: "bg-blue-50 text-[#0284c7] dark:bg-blue-950/60 dark:text-blue-300",
      valueClass: "text-foreground",
    },
    {
      key: "used",
      value: usedDisplay,
      label: $ui("Total Leave Used"),
      icon: "ri-time-line",
      iconClass: "bg-amber-50 text-amber-500 dark:bg-amber-950/60 dark:text-amber-400",
      valueClass: "text-amber-500",
    },
    {
      key: "available",
      value: availableDisplay,
      label: $ui("Total Leave Available"),
      icon: "ri-checkbox-circle-line",
      iconClass: "bg-emerald-50 text-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-400",
      valueClass: "text-emerald-600",
    },
  ];

  return (
    <section
      aria-label={$ui("Leave Summary")}
      className="rounded-xl border border-border bg-card p-4 shadow-2xs sm:p-5"
    >
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <i className="ri-calendar-event-line text-base text-[#0284c7]" />
        <h3 className="text-sm font-semibold text-foreground">
          {leaveTypeLabel ? $ui("{{value0}} Summary", { value0: $ui(leaveTypeLabel) }) : $ui("Leave Summary")}
        </h3>
      </div>

      <div className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-3 sm:gap-6">
        {rows.map((row) => (
          <div key={row.key} className="flex items-start gap-3">
            <div className={`flex size-9 shrink-0 items-center justify-center rounded-full ${row.iconClass}`}>
              <i className={`${row.icon} text-base`} />
            </div>
            <div className="min-w-0">
              <p className={`text-xl font-semibold leading-tight tracking-tight ${row.valueClass}`}>
                {row.value}
              </p>
              <p className="mt-0.5 text-xs font-medium text-muted-foreground">{row.label}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
