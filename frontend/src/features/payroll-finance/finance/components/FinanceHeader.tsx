import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Expense } from "../types";
import { FinanceExportMenu } from "./FinanceExportMenu";

interface FinanceHeaderProps {
  canManage: boolean;
  branchName?: string;
  onExportCSV?: () => void;
  onOpenNewExpense: () => void;
  onOpenPolicyModal?: () => void;
  expenses?: Expense[];
}

export const FinanceHeader = memo(function FinanceHeader({
  canManage,
  branchName,
  onOpenNewExpense,
  onOpenPolicyModal,
  expenses = [],
}: FinanceHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
          <span>{$ui("Corporate Finance")}</span>
          <i className="ri-arrow-right-s-line text-xs" />
          <span className="text-primary font-bold">{$ui("Expenses & Cashflow")}</span>
          {branchName && (
            <>
              <i className="ri-arrow-right-s-line text-xs" />
              <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-teal-800 font-bold text-[10px] flex items-center gap-1">
                <i className="ri-building-line text-[10px]" /> {branchName}
              </span>
            </>
          )}
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-2.5">{$ui("Finance & Expense Management")}<span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">{$ui("Branch Ledgers")}</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">{$ui("Track operational spending, review branch budgets, approve expenditures, and manage company cashflow.")}</p>
      </div>

      {/* Top Actions */}
      <div className="flex items-center gap-2.5 flex-wrap">
        {onOpenPolicyModal && canManage && (
          <button
            onClick={onOpenPolicyModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-teal-300/80 hover:bg-teal-50/50 text-teal-900 text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer"
            title={$ui("Configure branch-isolated financial policies and spending limits")}
          >
            <i className="ri-shield-keyhole-line text-teal-600 text-sm" />{$ui("Branch Policy")}</button>
        )}

        {/* 3-Format Export Dropdown */}
        <FinanceExportMenu expenses={expenses} />

        {canManage && (
          <button
            onClick={onOpenNewExpense}
            className="inline-flex items-center gap-2 bg-primary hover:bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold transition-all shadow-sm hover:shadow-md cursor-pointer active:scale-98"
          >
            <i className="ri-add-circle-line text-base font-bold" />{$ui("New Expense")}</button>
        )}
      </div>
    </div>
  );
});
