import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EmployeeItemRecord } from "../../types";
import { STATUS_META } from "../../constants";
import { initials } from "../../payrollApprovalUtils";

interface ItemizedRecordsTableViewProps {
  records: EmployeeItemRecord[];
}

export const ItemizedRecordsTableView = memo(function ItemizedRecordsTableView({
  records,
}: ItemizedRecordsTableViewProps) {
  const $ui = useAppUiText();
  if (records.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-border p-12 text-center shadow-2xs">
        <p className="font-extrabold text-sm text-foreground">{$ui("No Itemized Records Found")}</p>
        <p className="text-xs text-muted-foreground mt-1">{$ui("No records match the current period or search parameters.")}</p>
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
              <th className="px-5 py-3.5">{$ui("Period")}</th>
              <th className="px-5 py-3.5">{$ui("Base Salary")}</th>
              <th className="px-5 py-3.5">{$ui("Bonus")}</th>
              <th className="px-5 py-3.5">{$ui("Deductions")}</th>
              <th className="px-5 py-3.5">{$ui("Net Pay")}</th>
              <th className="px-5 py-3.5">{$ui("Status")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-xs">
            {records.map((rec) => {
              const emp = rec.employees;
              const statusMeta = STATUS_META[rec.status] || STATUS_META.processed;
              return (
                <tr key={rec.id} className="hover:bg-accent transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      {emp?.avatar_url ? (
                        <img
                          src={emp.avatar_url}
                          alt=""
                          className="w-8 h-8 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-extrabold flex items-center justify-center text-xs shrink-0">
                          {initials(emp?.first_name, emp?.last_name)}
                        </div>
                      )}
                      <div>
                        <span className="font-extrabold text-foreground block">
                          {emp ? $ui("{{value0}} {{value1}}", { value0: (emp.last_name), value1: (emp.first_name) }) : $ui("Employee")}
                        </span>
                        <span className="text-[10px] text-muted-foreground">{emp?.role || $ui("Staff")}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 font-bold text-foreground">
                    {emp?.department || $ui("General")}
                  </td>
                  <td className="px-5 py-3.5 font-extrabold text-foreground">{rec.month}</td>
                  <td className="px-5 py-3.5 text-foreground font-medium">
                    ${Number(rec.base_salary || 0).toLocaleString()}
                  </td>
                  <td className="px-5 py-3.5 text-emerald-600 font-semibold">
                    {rec.bonus > 0 ? $ui("+${{value0}}", { value0: (Number(rec.bonus).toLocaleString()) }) : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-rose-600 font-semibold">
                    {rec.deductions > 0 ? $ui("-${{value0}}", { value0: (Number(rec.deductions).toLocaleString()) }) : "—"}
                  </td>
                  <td className="px-5 py-3.5 font-black text-sm text-primary">
                    ${Number(rec.net_pay || 0).toLocaleString()}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${statusMeta.bg} ${statusMeta.text} ${statusMeta.border}`}
                    >
                      <i className={statusMeta.icon} />
                      {$ui(statusMeta.label)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
});
