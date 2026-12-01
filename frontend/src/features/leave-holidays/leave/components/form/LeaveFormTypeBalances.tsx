import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { LeaveTypeBalanceStats } from "../../types";
import { getLeaveTypeDisplay } from "../../utils/leaveDisplayUtils";

interface LeaveFormTypeBalancesProps {
  currentStats: LeaveTypeBalanceStats;
  /** Leave type name, used for the card heading (e.g. "Annual Leave Summary"). */
  leaveTypeLabel?: string;
}

const BALANCE_CARDS = [
  {
    key: "entitlement",
    statKey: "balance" as const,
    label: "Total Leave Entitlement",
    icon: "ri-calendar-2-line",
    iconColor: "#e11d48",
    background:
      "radial-gradient(130% 120% at 0% 108%, rgba(255,176,66,0.62) 0%, rgba(236,72,153,0.26) 36%, transparent 62%), radial-gradient(80% 130% at 12% -20%, rgba(255,255,255,0.30) 0%, transparent 55%), radial-gradient(95% 140% at 92% -15%, rgba(255,255,255,0.18) 0%, transparent 58%), linear-gradient(118deg, #be123c 0%, #e11d48 38%, #ec2d6b 68%, #db2777 100%)",
    shadowClass: "shadow-rose-500/30",
  },
  {
    key: "used",
    statKey: "used" as const,
    label: "Total Leave Used",
    icon: "ri-time-line",
    iconColor: "#6d28d9",
    background:
      "radial-gradient(120% 130% at 0% 115%, rgba(196,181,253,0.35) 0%, transparent 58%), radial-gradient(90% 140% at 88% -20%, rgba(255,255,255,0.22) 0%, transparent 58%), linear-gradient(118deg, #4c1d95 0%, #6d28d9 38%, #8b5cf6 66%, #a21caf 100%)",
    shadowClass: "shadow-violet-500/30",
  },
  {
    key: "available",
    statKey: "available" as const,
    label: "Total Leave Available",
    icon: "ri-checkbox-circle-line",
    iconColor: "#0d9488",
    background:
      "radial-gradient(130% 130% at 0% 112%, rgba(125,240,255,0.72) 0%, rgba(34,211,238,0.32) 32%, transparent 62%), radial-gradient(95% 140% at 88% -20%, rgba(255,255,255,0.24) 0%, transparent 58%), linear-gradient(118deg, #0e5f7a 0%, #0891b2 35%, #06b6d4 68%, #22d3ee 100%)",
    shadowClass: "shadow-cyan-500/30",
  },
];

export function LeaveFormTypeBalances({
  currentStats,
  leaveTypeLabel,
}: LeaveFormTypeBalancesProps) {
  const $ui = useAppUiText();
  const stats = currentStats || { balance: 0, used: 0, available: 0 };

  // Headings follow the bilingual reference, e.g. "Annual Leave (ការឈប់សម្រាកប្រចាំឆ្នាំ) Summary".
  const knownTypeName = leaveTypeLabel ? getLeaveTypeDisplay(leaveTypeLabel).fullName : "";
  const typeHeading =
    knownTypeName && knownTypeName !== leaveTypeLabel
      ? knownTypeName.replace(/\(\s+/g, "(").replace(/\s+\)/g, ")")
      : leaveTypeLabel;

  const formatValue = (v: number | string | undefined | null) => {
    if (v === "No limit" || v === "Unlimited" || v === undefined || v === null) {
      return 0;
    }
    return v;
  };

  return (
    <section
      aria-label={$ui("Leave Summary")}
      className="rounded-2xl border border-border bg-card p-3.5 shadow-sm sm:p-5 dark:border-white/10 dark:bg-slate-900/60"
    >
      <div className="flex items-center gap-3 sm:gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[#e1ecfe] text-[#1a73e8] sm:size-12 dark:bg-blue-500/15 dark:text-blue-400">
          <i className="ri-calendar-2-line text-xl" />
        </span>
        <span className="h-8 w-px shrink-0 bg-slate-200 sm:h-9 dark:bg-white/15" />
        <h3 className="min-w-0 text-sm font-bold leading-snug text-slate-800 sm:text-[15px] dark:text-slate-100">
          {typeHeading ? $ui(typeHeading) : $ui("Leave")}{" "}
          <span className="font-bold text-slate-500 dark:text-slate-400">{$ui("Summary")}</span>
        </h3>
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-3 sm:mt-4 sm:grid-cols-3 sm:gap-4">
        {BALANCE_CARDS.map((card) => (
          <div
            key={card.key}
            className={`relative isolate overflow-hidden rounded-[22px] shadow-lg ring-1 ring-inset ring-white/25 ${card.shadowClass}`}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10"
              style={{ background: card.background }}
            />
            {/* Glass light sweeps. Inline colours: the dark-theme stylesheet force-overrides
                every class containing "bg-white", which would flatten these highlights. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-12 -top-20 -z-10 h-44 w-[145%] -rotate-12 rounded-full blur-xl"
              style={{ background: "rgba(255,255,255,0.12)" }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -right-12 -z-10 h-40 w-[80%] -rotate-12 rounded-full blur-xl"
              style={{ background: "rgba(255,255,255,0.12)" }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 -bottom-px -z-10 h-px blur-[0.5px]"
              style={{ background: "rgba(255,255,255,0.7)" }}
            />

            <div className="relative flex items-center gap-3 p-3.5 sm:gap-3.5 sm:p-4">
              <span
                className="grid size-12 shrink-0 place-items-center rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] ring-1 ring-inset ring-white/50 sm:size-14"
                style={{ background: "rgba(255,255,255,0.42)" }}
              >
                <i
                  className={`${card.icon} text-xl sm:text-2xl`}
                  style={{ color: card.iconColor }}
                />
              </span>
              <span
                className="h-11 w-px shrink-0 sm:h-12"
                style={{ background: "rgba(255,255,255,0.45)" }}
              />
              <div className="min-w-0">
                <p className="text-2xl font-bold leading-none tracking-tight text-white drop-shadow-sm sm:text-3xl">
                  {formatValue(stats[card.statKey])}
                </p>
                <p className="mt-1.5 text-[11px] font-semibold leading-snug text-white/90 sm:text-xs">
                  {$ui(card.label)}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
