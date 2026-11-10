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
  return (
    <div className="space-y-3 pt-4 border-t border-slate-100">
      <div className="flex items-center gap-2">
        <i className="ri-money-dollar-circle-line text-emerald-600 text-sm" />
        <h4 className="text-xs font-black text-slate-600 uppercase tracking-wider">
          4. Compensation, Tax &amp; Payroll Setup
        </h4>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Basic Salary */}
        <div className="p-3 bg-emerald-50/50 rounded-2xl border border-emerald-100">
          <span className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider block">
            Basic Salary
          </span>
          <p className="text-sm font-black text-emerald-700 mt-1">
            {candidate.basic_salary
              ? `$${candidate.basic_salary.toLocaleString()} / mo`
              : candidate.expected_salary
              ? `$${candidate.expected_salary.toLocaleString()} / mo`
              : "Pending"}
          </p>
        </div>

        {/* Tax Method */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Tax Method
          </span>
          <p className="text-xs font-bold text-slate-800 mt-1">
            {candidate.tax_method || "Resident"}
          </p>
        </div>

        {/* Allowance */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Allowance
          </span>
          <p className="text-xs font-bold text-slate-800 mt-1">
            {candidate.allowance || <span className="text-slate-400 font-normal italic">None</span>}
          </p>
        </div>

        {/* Bank Account */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100 group relative">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Bank Account
          </span>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-mono font-bold text-slate-800 truncate">
              {candidate.bank_account_number || <span className="text-slate-400 font-normal italic font-sans">Not recorded</span>}
            </p>
            {candidate.bank_account_number && (
              <button
                type="button"
                onClick={() => onCopy(candidate.bank_account_number, "Bank Account")}
                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
                title="Copy Bank Account"
              >
                <i className={copiedField === "Bank Account" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
              </button>
            )}
          </div>
        </div>

        {/* NSSF */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100 group relative">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            NSSF Number
          </span>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-mono font-bold text-slate-800 truncate">
              {candidate.nssf_number || <span className="text-slate-400 font-normal italic font-sans">Not recorded</span>}
            </p>
            {candidate.nssf_number && (
              <button
                type="button"
                onClick={() => onCopy(candidate.nssf_number, "NSSF Number")}
                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
                title="Copy NSSF Number"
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
