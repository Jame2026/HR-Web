import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BranchScheduleData } from "./types";

interface Props {
  branch: BranchScheduleData;
}

export const WorkingHoursKpiCards = memo(function WorkingHoursKpiCards({ branch }: Props) {
  const $ui = useAppUiText();
  const startTime = branch.work_start_time ? branch.work_start_time.slice(0, 5) : "08:00";
  const endTime = branch.work_end_time ? branch.work_end_time.slice(0, 5) : "17:00";
  const breakStart = branch.break_start_time ? branch.break_start_time.slice(0, 5) : "12:00";
  const breakEnd = branch.break_end_time ? branch.break_end_time.slice(0, 5) : "13:00";
  const lateGrace = branch.late_grace_minutes ?? 15;
  const earlyGrace = branch.early_leave_grace_minutes ?? 15;
  const isAutoCheckout = branch.is_auto_checkout_enabled ?? true;
  const autoCheckoutTime = branch.auto_checkout_time ? branch.auto_checkout_time.slice(0, 5) : "18:00";

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
      {/* 1. Standard Schedule */}
      <div className="bg-white rounded-2xl border border-border p-4 sm:p-5 flex flex-col justify-between shadow-2xs">
        <div>
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">{$ui("Working Hours")}</span>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="text-xl font-black text-foreground font-mono tracking-tight">
              {startTime} – {endTime}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-muted text-[11px] font-bold text-foreground">{$ui("8h / day")}</span>
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-border flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
          <i className="ri-calendar-line text-muted-foreground text-xs" />
          <span>{$ui("Mon – Fri · Sat (Half)")}</span>
        </div>
      </div>

      {/* 2. Lunch Break */}
      <div className="bg-white rounded-2xl border border-border p-4 sm:p-5 flex flex-col justify-between shadow-2xs">
        <div>
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">{$ui("Lunch Break")}</span>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="text-xl font-black text-foreground font-mono tracking-tight">
              {breakStart} – {breakEnd}
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                branch.is_four_punch_enabled
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60"
                  : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60"
              }`}
            >
              {branch.is_four_punch_enabled ? $ui("4-Punch") : $ui("Auto-Deduct")}
            </span>
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-border flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
          <i className="ri-restaurant-line text-muted-foreground text-xs" />
          <span>{$ui("60 min break")}</span>
        </div>
      </div>

      {/* 3. Late Grace */}
      <div className="bg-white rounded-2xl border border-border p-4 sm:p-5 flex flex-col justify-between shadow-2xs">
        <div>
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">{$ui("Late Grace")}</span>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="text-xl font-black text-foreground font-mono">
              {lateGrace}{$ui("min")}</span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 border border-emerald-200/60">{$ui("Shift Rule")}</span>
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-border flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
          <i className="ri-timer-line text-muted-foreground text-xs" />
          <span>{$ui("Grace tolerance")}</span>
        </div>
      </div>

      {/* 4. Early Departure Grace */}
      <div className="bg-white rounded-2xl border border-border p-4 sm:p-5 flex flex-col justify-between shadow-2xs">
        <div>
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">{$ui("Early Leave Grace")}</span>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="text-xl font-black text-foreground font-mono">
              {earlyGrace}{$ui("min")}</span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/40 text-[11px] font-bold text-indigo-700 dark:text-indigo-400 border border-indigo-200/60">{$ui("Window")}</span>
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-border flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
          <i className="ri-logout-box-r-line text-muted-foreground text-xs" />
          <span>{$ui("Exit buffer")}</span>
        </div>
      </div>

      {/* 5. Auto Check-Out */}
      <div className="bg-white rounded-2xl border border-border p-4 sm:p-5 flex flex-col justify-between shadow-2xs">
        <div>
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">{$ui("Auto Check-Out")}</span>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="text-xl font-black text-foreground font-mono">
              {isAutoCheckout ? autoCheckoutTime : $ui("Disabled")}
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                isAutoCheckout
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60"
                  : "bg-muted text-foreground border-border"
              }`}
            >
              {isAutoCheckout ? $ui("Active") : $ui("Off")}
            </span>
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-border flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
          <i className="ri-shield-check-line text-muted-foreground text-xs" />
          <span>{isAutoCheckout ? $ui("Auto at {{value0}}", { value0: (autoCheckoutTime) }) : $ui("Manual check-out")}</span>
        </div>
      </div>
    </div>
  );
});
