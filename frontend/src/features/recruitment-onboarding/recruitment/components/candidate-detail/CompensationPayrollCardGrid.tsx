import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Candidate } from "../../types";

interface CompensationPayrollCardGridProps {
  candidate: Candidate;
  copiedField: string | null;
  onCopy: (text: string | null | undefined, label: string) => void;
}

export const CompensationPayrollCardGrid = memo(function CompensationPayrollCardGrid({
  candidate,
  copiedField,
  onCopy,
}: CompensationPayrollCardGridProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-3 pt-4 border-t border-border">
      <div className="flex items-center gap-2">
        <i className="ri-money-dollar-circle-line text-emerald-600 text-sm" />
        <h4 className="text-xs font-black text-foreground uppercase tracking-wider">{$ui("4. Compensation, Tax & Payroll Setup")}</h4>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Basic Salary */}
        <div className="p-3 bg-emerald-50/50 rounded-sm border border-emerald-100">
          <span className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider block">{$ui("Basic Salary")}</span>
          <p className="text-sm font-black text-emerald-700 mt-1">
            {candidate.basic_salary
              ? $ui("${{value0}} / mo", { value0: (candidate.basic_salary.toLocaleString()) })
              : candidate.expected_salary
              ? $ui("${{value0}} / mo", { value0: (candidate.expected_salary.toLocaleString()) })
              : $ui("Pending")}
          </p>
        </div>

        {/* Tax Method */}
        <div className="p-3 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Tax Method")}</span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.tax_method || $ui("Resident")}
          </p>
        </div>

        {/* Allowance */}
        <div className="p-3 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Allowance")}</span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.allowance || <span className="text-muted-foreground font-normal italic">{$ui("None")}</span>}
          </p>
        </div>

        {/* Bank Account */}
        <div className="p-3 bg-muted rounded-sm border border-border group relative">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Bank Account")}</span>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-mono font-bold text-foreground truncate">
              {candidate.bank_account_number || <span className="text-muted-foreground font-normal italic font-sans">{$ui("Not recorded")}</span>}
            </p>
            {candidate.bank_account_number && (
              <button
                type="button"
                onClick={() => onCopy(candidate.bank_account_number, "Bank Account")}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground text-xs cursor-pointer"
                title={$ui("Copy Bank Account")}
              >
                <i className={copiedField === "Bank Account" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
              </button>
            )}
          </div>
        </div>

        {/* NSSF */}
        <div className="p-3 bg-muted rounded-sm border border-border group relative">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("NSSF Number")}</span>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-mono font-bold text-foreground truncate">
              {candidate.nssf_number || <span className="text-muted-foreground font-normal italic font-sans">{$ui("Not recorded")}</span>}
            </p>
            {candidate.nssf_number && (
              <button
                type="button"
                onClick={() => onCopy(candidate.nssf_number, "NSSF Number")}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground text-xs cursor-pointer"
                title={$ui("Copy NSSF Number")}
              >
                <i className={copiedField === "NSSF Number" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
