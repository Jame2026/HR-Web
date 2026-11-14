import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { PayrollRecord } from "../../types";
import { STATUS_CONFIG } from "../../constants";
import { initials } from "../../payrollUtils";

interface PayrollTableRowProps {
  record: PayrollRecord;
  canViewAll: boolean;
  onUpdateStatus: (id: string, status: "paid" | "processed" | "pending") => void;
  onOpenPayslip: (r: PayrollRecord) => void;
  onEditRecord: (r: PayrollRecord) => void;
  onDeleteRecord: (id: string, empName: string) => void;
}

export const PayrollTableRow = memo(function PayrollTableRow({
  record,
  canViewAll,
  onUpdateStatus,
  onOpenPayslip,
  onEditRecord,
  onDeleteRecord,
}: PayrollTableRowProps) {
  const $ui = useAppUiText();
  const emp = record.employees;
  const empName = emp ? `${emp.last_name} ${emp.first_name}` : "Unknown Employee";
  const statusCfg = STATUS_CONFIG[record.status] || STATUS_CONFIG.processed;

  return (
    <tr className="hover:bg-accent transition-colors group text-xs">
      {/* Employee Info */}
      <td className="px-5 py-4">
        <div className="flex items-center gap-3">
          {emp?.avatar_url ? (
            <img
              src={emp.avatar_url}
              alt=""
              className="w-9 h-9 rounded-full object-cover shrink-0 border border-border"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-primary/10 dark:bg-sky-400/15 text-primary dark:text-sky-300 font-extrabold flex items-center justify-center text-xs shrink-0">
              {$ui(initials(emp?.first_name, emp?.last_name))}
            </div>
          )}
          <div className="min-w-0">
            {emp ? (
              <Link
                to={`/employees/${emp.id}`}
                className="font-extrabold text-foreground hover:text-primary dark:hover:text-sky-300 truncate block transition-colors"
              >
                {empName}
              </Link>
            ) : (
              <span className="font-bold text-muted-foreground">{$ui("Former Staff Member")}</span>
            )}
            <p className="text-[11px] text-muted-foreground truncate mt-0.5">
              {emp?.role || $ui("Staff")}
            </p>
          </div>
        </div>
      </td>

      {/* Department & Branch */}
      <td className="px-5 py-4">
        <span className="font-bold text-foreground">
          {emp?.department || $ui("General")}
        </span>
        {emp?.branches?.name && (
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {emp.branches.name}
          </p>
        )}
      </td>

      {/* Month Period */}
      <td className="px-5 py-4">
        <span className="font-extrabold text-foreground">
          {record.month}
        </span>
      </td>

      {/* Base Salary */}
      <td className="px-5 py-4 text-foreground font-medium">
        ${$ui(Number(record.base_salary || 0).toLocaleString())}
      </td>

      {/* Bonuses */}
      <td className="px-5 py-4 text-emerald-600 dark:text-emerald-400 font-semibold">
        {record.bonus > 0 ? $ui("+${{value0}}", { value0: (Number(record.bonus).toLocaleString()) }) : "—"}
      </td>

      {/* Deductions */}
      <td className="px-5 py-4 text-rose-600 dark:text-rose-400 font-semibold">
        {record.deductions > 0 ? $ui("-${{value0}}", { value0: (Number(record.deductions).toLocaleString()) }) : "—"}
      </td>

      {/* Net Pay */}
      <td className="px-5 py-4">
        <span className="text-sm font-black text-primary dark:text-sky-300">
          ${$ui(Number(record.net_pay || 0).toLocaleString())}
        </span>
      </td>

      {/* Status */}
      <td className="px-5 py-4">
        {canViewAll ? (
          <select
            value={record.status}
            onChange={(e) => onUpdateStatus(record.id, e.target.value as any)}
            className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full border cursor-pointer focus:outline-none transition-all ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border}`}
          >
            <option value="paid">{$ui("Paid")}</option>
            <option value="processed">{$ui("Processed")}</option>
            <option value="pending">{$ui("Pending")}</option>
          </select>
        ) : (
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border}`}
          >
            <i className={statusCfg.icon} />
            {$ui(statusCfg.label)}
          </span>
        )}
      </td>

      {/* Actions */}
      <td className="px-5 py-4 text-right">
        <div className="flex items-center justify-end gap-1.5 opacity-80 group-hover:opacity-100">
          <button
            onClick={() => onOpenPayslip(record)}
            className="p-1.5 text-muted-foreground hover:text-primary dark:hover:text-sky-300 hover:bg-accent rounded-lg transition-colors cursor-pointer"
            title={$ui("View Official Payslip")}
          >
            <i className="ri-file-list-3-line text-sm" />
          </button>

          {canViewAll && (
            <>
              <button
                onClick={() => onEditRecord(record)}
                className="p-1.5 text-muted-foreground hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-500/10 rounded-lg transition-colors cursor-pointer"
                title={$ui("Edit Record")}
              >
                <i className="ri-edit-line text-sm" />
              </button>
              <button
                onClick={() => onDeleteRecord(record.id, empName)}
                className="p-1.5 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                title={$ui("Delete Entry")}
              >
                <i className="ri-delete-bin-line text-sm" />
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
});
