import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { PayrollStats } from "../types";

interface PayrollStatsRowProps {
  stats: PayrollStats;
  filterStatus: string;
  onFilterStatus: (status: string) => void;
}

export const PayrollStatsRow = memo(function PayrollStatsRow({
  stats,
  filterStatus,
  onFilterStatus,
}: PayrollStatsRowProps) {
  const $ui = useAppUiText();
  const { totalBase, totalBonus, totalDeductions, totalNet, employeeCount, avgNetPay, pendingCount } = stats;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 mb-6">
      {/* Net Payout */}
      <div
        onClick={() => onFilterStatus("all")}
        className={`bg-white border rounded-2xl p-4 transition-all cursor-pointer shadow-2xs hover:shadow-xs relative overflow-hidden group ${
          filterStatus === "all"
            ? "border-primary dark:border-sky-400 ring-2 ring-primary/10 dark:ring-sky-400/15"
            : "border-border"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-primary dark:text-sky-400 uppercase tracking-wider">{$ui("Total Net Pay")}</span>
          <div className="w-7 h-7 rounded-lg bg-primary/10 dark:bg-sky-400/15 text-primary dark:text-sky-400 flex items-center justify-center">
            <i className="ri-bank-card-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-primary dark:text-sky-300 mt-2">
          ${$ui((totalNet / 1000).toFixed(1))}k
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          ${$ui(totalNet.toLocaleString())}{" "}{$ui("net across")}{" "}{employeeCount}{$ui("records")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary dark:bg-sky-400" />
      </div>

      {/* Total Base Salary */}
      <div className="bg-white border border-border rounded-2xl p-4 shadow-2xs relative overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-foreground uppercase tracking-wider">{$ui("Total Base Salary")}</span>
          <div className="w-7 h-7 rounded-lg bg-muted text-foreground flex items-center justify-center">
            <i className="ri-money-dollar-circle-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-foreground mt-2">
          ${$ui((totalBase / 1000).toFixed(1))}k
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Avg $")}{$ui((avgNetPay / 1000).toFixed(1))}{$ui("k / employee")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-muted-foreground" />
      </div>

      {/* Total Bonuses */}
      <div
        onClick={() => onFilterStatus("paid")}
        className={`bg-white border rounded-2xl p-4 transition-all cursor-pointer shadow-2xs hover:shadow-xs relative overflow-hidden group ${
          filterStatus === "paid"
            ? "border-emerald-500 ring-2 ring-emerald-500/10"
            : "border-border"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">{$ui("Bonuses & Additions")}</span>
          <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <i className="ri-gift-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-2">
          +${$ui((totalBonus / 1000).toFixed(1))}k
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Performance & allowances")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
      </div>

      {/* Total Deductions */}
      <div className="bg-white border border-border rounded-2xl p-4 shadow-2xs relative overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">{$ui("Total Deductions")}</span>
          <div className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <i className="ri-calculator-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-rose-700 dark:text-rose-400 mt-2">
          -${$ui((totalDeductions / 1000).toFixed(1))}k
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Taxes, benefits & withholdings")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-rose-500" />
      </div>

      {/* Pending Approval */}
      <div
        onClick={() => onFilterStatus("pending")}
        className={`col-span-2 lg:col-span-1 bg-white border rounded-2xl p-4 transition-all cursor-pointer shadow-2xs hover:shadow-xs relative overflow-hidden group ${
          filterStatus === "pending"
            ? "border-amber-500 ring-2 ring-amber-500/10"
            : "border-border"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">{$ui("Pending Approval")}</span>
          <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <i className="ri-time-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-amber-700 dark:text-amber-400 mt-2">
          {pendingCount}
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Awaiting sign-off")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-500" />
      </div>
    </div>
  );
});
