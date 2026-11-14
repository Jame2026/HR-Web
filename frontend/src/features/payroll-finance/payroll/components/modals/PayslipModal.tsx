import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { PayrollRecord } from "../../types";
import { printPayslip } from "../../payrollUtils";

interface PayslipModalProps {
  record: PayrollRecord | null;
  onClose: () => void;
}

export const PayslipModal = memo(function PayslipModal({
  record,
  onClose,
}: PayslipModalProps) {
  const $ui = useAppUiText();
  if (!record) return null;

  const empName = record.employees
    ? `${record.employees.last_name} ${record.employees.first_name}`
    : "Employee";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-border pb-4 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 dark:bg-sky-400/15 text-primary dark:text-sky-300 flex items-center justify-center">
              <i className="ri-file-text-line text-lg" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-foreground">{$ui("Official Payslip Preview")}</h3>
              <p className="text-xs text-muted-foreground">{$ui("Period:")}{record.month}{" "}{$ui("&middot;")}{" "}{empName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Payslip Card Preview */}
        <div className="bg-muted rounded-2xl p-5 border border-border space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-2 pb-3 border-b border-border">
            <div>
              <span className="text-muted-foreground block">{$ui("Department")}</span>
              <span className="font-bold text-foreground">
                {record.employees?.department || $ui("General")}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">{$ui("Role")}</span>
              <span className="font-bold text-foreground">
                {record.employees?.role || $ui("Team Member")}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-foreground">{$ui("Base Salary")}</span>
              <span className="font-bold text-foreground">
                ${$ui(Number(record.base_salary).toLocaleString())}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-emerald-600 dark:text-emerald-400">{$ui("Bonuses & Allowances")}</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                +${$ui(Number(record.bonus).toLocaleString())}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-rose-600 dark:text-rose-400">{$ui("Taxes & Deductions")}</span>
              <span className="font-bold text-rose-600 dark:text-rose-400">
                -${$ui(Number(record.deductions).toLocaleString())}
              </span>
            </div>
            <div className="flex justify-between pt-3 border-t border-border text-sm font-black text-primary dark:text-sky-300">
              <span>{$ui("Net Take-Home Pay")}</span>
              <span>${$ui(Number(record.net_pay).toLocaleString())}</span>
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground dark:hover:text-white hover:bg-accent rounded-xl transition-colors cursor-pointer"
          >{$ui("Close")}</button>
          <button
            onClick={() => printPayslip(record)}
            className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <i className="ri-printer-line text-sm" />{$ui("Print / Save PDF")}</button>
        </div>
      </div>
    </div>
  );
});
