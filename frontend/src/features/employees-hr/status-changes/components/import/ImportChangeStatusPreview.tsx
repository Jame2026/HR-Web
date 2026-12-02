import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { ParsedMovementRow } from "./importChangeStatusParser";

interface ImportChangeStatusPreviewProps {
  fileName?: string;
  parsedRows: ParsedMovementRow[];
  validCount: number;
  invalidCount: number;
}

export const ImportChangeStatusPreview: React.FC<ImportChangeStatusPreviewProps> = ({
  fileName,
  parsedRows,
  validCount,
  invalidCount,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-muted rounded border border-border">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-foreground">{$ui("Total:")}<strong className="text-foreground">{parsedRows.length}</strong></span>
          <span className="font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
            <i className="ri-checkbox-circle-fill text-xs" />{$ui("Ready:")}<strong>{validCount}</strong>
          </span>
          {invalidCount > 0 && (
            <span className="font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1">
              <i className="ri-error-warning-fill text-xs" />{$ui("Needs Review:")}<strong>{invalidCount}</strong>
            </span>
          )}
        </div>
        {fileName && <span className="text-[11px] text-muted-foreground">{fileName}</span>}
      </div>

      <div className="border border-border rounded overflow-hidden">
        <div
          className="overflow-x-auto max-h-64 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          role="region"
          aria-label={$ui("Preview & Verify")}
          tabIndex={0}
        >
          <table className="w-full text-left border-collapse text-[11px] whitespace-nowrap">
            <thead className="bg-muted sticky top-0 z-10 text-foreground font-semibold border-b border-border">
              <tr>
                <th className="p-2 text-center">{$ui("No")}</th>
                <th className="p-2">{$ui("Validation")}</th>
                <th className="p-2">{$ui("Effective Date")}</th>
                <th className="p-2">{$ui("Status Type")}</th>
                <th className="p-2">{$ui("Employee Code")}</th>
                <th className="p-2">{$ui("Employee Name")}</th>
                <th className="p-2">{$ui("Division")}</th>
                <th className="p-2">{$ui("Department")}</th>
                <th className="p-2">{$ui("Position")}</th>
                <th className="p-2">{$ui("Business Unit")}</th>
                <th className="p-2">{$ui("Site")}</th>
                <th className="p-2">{$ui("Contract Type")}</th>
                <th className="p-2">{$ui("Contract Date")}</th>
                <th className="p-2">{$ui("Employee Level")}</th>
                <th className="p-2">{$ui("Employee Type")}</th>
                <th className="p-2">{$ui("Supervisor")}</th>
                <th className="p-2">{$ui("Head of Div. / Depart.")}</th>
                <th className="p-2">{$ui("Salary")}</th>
                <th className="p-2">{$ui("Salary After Probation")}</th>
                <th className="p-2">{$ui("Remark")}</th>
                <th className="p-2">{$ui("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-white">
              {parsedRows.map((r) => (
                <tr
                  key={r.rowNumber}
                  className={r.isValid ? "hover:bg-accent" : r.isDuplicate ? "bg-amber-50/40 hover:bg-amber-50/60" : "bg-rose-50/40 dark:bg-rose-950/20"}
                >
                  <td className="p-2 text-center text-muted-foreground font-mono">#{r.rowNumber}</td>
                  <td className="p-2">
                    {r.isValid ? (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">{$ui("Ready")}</span>
                    ) : r.isDuplicate ? (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-amber-50 text-amber-700 border border-amber-200" title={$ui("Record already exists")}>{$ui("Already Exists")}</span>
                    ) : (
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-rose-50 text-rose-700 border border-rose-200"
                        title={r.errors.join("; ")}
                      >
                        {r.errors[0]}
                      </span>
                    )}
                  </td>
                  <td className="p-2">{r.effectiveDate}</td>
                  <td className="p-2 font-medium">{r.statusType}</td>
                  <td className="p-2 font-mono text-[11px]">{r.employeeCode}</td>
                  <td className="p-2 font-semibold text-foreground">{r.employeeName}</td>
                  <td className="p-2">{r.division}</td>
                  <td className="p-2 font-medium">{r.department}</td>
                  <td className="p-2">{r.position}</td>
                  <td className="p-2">{r.bu}</td>
                  <td className="p-2">{r.site}</td>
                  <td className="p-2">{r.contractType}</td>
                  <td className="p-2">{r.contractDate}</td>
                  <td className="p-2">{r.employeeLevel}</td>
                  <td className="p-2">{r.employeeType}</td>
                  <td className="p-2">{r.supervisor}</td>
                  <td className="p-2">{r.headOfDepartment}</td>
                  <td className="p-2 font-mono">{r.salary}</td>
                  <td className="p-2 font-mono">{r.salaryAfterProbation}</td>
                  <td className="p-2 max-w-[150px] truncate" title={r.remarks}>{r.remarks || "—"}</td>
                  <td className="p-2">
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {r.status || $ui("Recorded")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
