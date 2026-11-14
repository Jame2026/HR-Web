import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { PayrollRecord } from "../../types";
import { PayrollTableRow } from "./PayrollTableRow";

interface PayrollTableViewProps {
  records: PayrollRecord[];
  canViewAll: boolean;
  onUpdateStatus: (id: string, status: "paid" | "processed" | "pending") => void;
  onOpenPayslip: (r: PayrollRecord) => void;
  onEditRecord: (r: PayrollRecord) => void;
  onDeleteRecord: (id: string, empName: string) => void;
}

export const PayrollTableView = memo(function PayrollTableView({
  records,
  canViewAll,
  onUpdateStatus,
  onOpenPayslip,
  onEditRecord,
  onDeleteRecord,
}: PayrollTableViewProps) {
  const $ui = useAppUiText();
  if (records.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-border p-12 text-center shadow-2xs">
        <div className="w-12 h-12 bg-muted text-muted-foreground rounded-2xl flex items-center justify-center text-2xl mx-auto mb-2">
          <i className="ri-file-search-line" />
        </div>
        <p className="font-extrabold text-sm text-foreground">{$ui("No Payroll Records Found")}</p>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">{$ui("No records match the current period, department, or search filters.")}</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-border overflow-hidden shadow-2xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-muted border-b border-border text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">
              <th className="px-5 py-3.5">{$ui("Employee")}</th>
              <th className="px-5 py-3.5">{$ui("Department")}</th>
              <th className="px-5 py-3.5">{$ui("Month")}</th>
              <th className="px-5 py-3.5">{$ui("Base Salary")}</th>
              <th className="px-5 py-3.5">{$ui("Bonus")}</th>
              <th className="px-5 py-3.5">{$ui("Deductions")}</th>
              <th className="px-5 py-3.5">{$ui("Net Pay")}</th>
              <th className="px-5 py-3.5">{$ui("Status")}</th>
              <th className="px-5 py-3.5 text-right">{$ui("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {records.map((record) => (
              <PayrollTableRow
                key={record.id}
                record={record}
                canViewAll={canViewAll}
                onUpdateStatus={onUpdateStatus}
                onOpenPayslip={onOpenPayslip}
                onEditRecord={onEditRecord}
                onDeleteRecord={onDeleteRecord}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
