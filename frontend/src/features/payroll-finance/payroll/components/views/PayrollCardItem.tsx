import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { PayrollRecord } from "../../types";
import { STATUS_CONFIG } from "../../constants";
import { initials } from "../../payrollUtils";

interface PayrollCardItemProps {
  record: PayrollRecord;
  canViewAll: boolean;
  onUpdateStatus: (id: string, status: "paid" | "processed" | "pending") => void;
  onOpenPayslip: (r: PayrollRecord) => void;
  onEditRecord: (r: PayrollRecord) => void;
  onDeleteRecord: (id: string, empName: string) => void;
}

export const PayrollCardItem = memo(function PayrollCardItem({
  record,
  canViewAll,
  onOpenPayslip,
  onEditRecord,
  onDeleteRecord,
}: PayrollCardItemProps) {
  const $ui = useAppUiText();
  const emp = record.employees;
  const empName = emp ? `${emp.last_name} ${emp.first_name}` : "Unknown Employee";
  const statusCfg = STATUS_CONFIG[record.status] || STATUS_CONFIG.processed;

  return (
    <div className="bg-white rounded-3xl border border-border p-5 shadow-2xs hover:shadow-xs transition-all space-y-4 flex flex-col justify-between">
      <div>
        {/* Header: Employee & Status */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            {emp?.avatar_url ? (
              <img
                src={emp.avatar_url}
                alt=""
                className="w-10 h-10 rounded-full object-cover shrink-0 border border-border"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-primary/10 dark:bg-sky-400/15 text-primary dark:text-sky-300 font-extrabold flex items-center justify-center text-xs shrink-0">
                {$ui(initials(emp?.first_name, emp?.last_name))}
              </div>
            )}
            <div className="min-w-0">
              {emp ? (
                <Link
                  to={`/employees/${emp.id}`}
                  className="font-extrabold text-xs sm:text-sm text-foreground hover:text-primary dark:hover:text-sky-300 truncate block transition-colors"
                >
                  {empName}
                </Link>
              ) : (
                <span className="font-bold text-muted-foreground text-xs">{$ui("Former Staff")}</span>
              )}
              <p className="text-[11px] text-muted-foreground truncate">
                {emp?.role || $ui("Staff")}{" "}{$ui("&middot;")}{" "}{emp?.department || $ui("General")}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full border shrink-0 ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border}`}
          >
            <i className={statusCfg.icon} />
            {$ui(statusCfg.label)}
          </span>
        </div>

        {/* Net Take-Home Hero */}
        <div className="p-3 bg-muted rounded-2xl border border-border flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Net Take-Home")}</span>
            <span className="text-xl font-black text-primary dark:text-sky-300">
              ${$ui(Number(record.net_pay || 0).toLocaleString())}
            </span>
          </div>
          <span className="text-xs font-extrabold text-foreground px-2.5 py-1 bg-white rounded-xl shadow-2xs">
            {record.month}
          </span>
        </div>

        {/* Breakdown Row */}
        <div className="grid grid-cols-3 gap-2 mt-3 text-center text-xs">
          <div className="p-2 rounded-xl bg-muted">
            <span className="text-[10px] text-muted-foreground block">{$ui("Base")}</span>
            <span className="font-bold text-foreground">
              ${$ui(Number(record.base_salary || 0).toLocaleString())}
            </span>
          </div>
          <div className="p-2 rounded-xl bg-emerald-50/50 dark:bg-emerald-500/10">
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block">{$ui("Bonus")}</span>
            <span className="font-bold text-emerald-700 dark:text-emerald-300">
              +${$ui(Number(record.bonus || 0).toLocaleString())}
            </span>
          </div>
          <div className="p-2 rounded-xl bg-rose-50/50 dark:bg-rose-500/10">
            <span className="text-[10px] text-rose-600 dark:text-rose-400 block">{$ui("Deduct")}</span>
            <span className="font-bold text-rose-700 dark:text-rose-300">
              -${$ui(Number(record.deductions || 0).toLocaleString())}
            </span>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
        <button
          onClick={() => onOpenPayslip(record)}
          className="flex-1 py-1.5 px-3 bg-muted hover:bg-accent text-foreground rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <i className="ri-file-list-3-line" />{$ui("Payslip")}</button>

        {canViewAll && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => onEditRecord(record)}
              className="p-1.5 text-muted-foreground hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-500/10 rounded-lg transition-colors cursor-pointer"
              title={$ui("Edit")}
            >
              <i className="ri-edit-line text-xs" />
            </button>
            <button
              onClick={() => onDeleteRecord(record.id, empName)}
              className="p-1.5 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
              title={$ui("Delete")}
            >
              <i className="ri-delete-bin-line text-xs" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
