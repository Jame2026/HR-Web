import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { ParsedMovementRow } from "./importChangeStatusParser";

interface ImportChangeStatusPreviewProps {
  fileName?: string;
  parsedRows: ParsedMovementRow[];
  validCount: number;
  invalidCount: number;
  onReset: () => void;
}

export const ImportChangeStatusPreview: React.FC<ImportChangeStatusPreviewProps> = ({
  fileName,
  parsedRows,
  validCount,
  invalidCount,
  onReset,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between bg-muted p-3 rounded border border-border">
        <div className="flex items-center gap-3">
          <span className="font-medium text-foreground">{$ui("File:")}{" "}{fileName}</span>
          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold text-[11px]">
            ✓ {validCount}{$ui("Ready to Import")}</span>
          {invalidCount > 0 && (
            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold text-[11px]">
              ⚠ {invalidCount}{$ui("Skipped / Existing")}</span>
          )}
        </div>
        <button
          type="button"
          onClick={onReset}
          className="text-muted-foreground hover:text-foreground text-xs underline cursor-pointer"
        >{$ui("Upload different file")}</button>
      </div>

      <div className="w-full overflow-x-auto border border-border max-h-[50vh]">
        <table className="w-full text-left text-xs border-collapse whitespace-nowrap">
          <thead className="bg-muted sticky top-0 border-b border-border text-foreground font-semibold text-[11px]">
            <tr>
              <th className="py-2 px-2.5 w-10 text-center">{$ui("No")}</th>
              <th className="py-2 px-2.5">{$ui("Validation")}</th>
              <th className="py-2 px-2.5">{$ui("Effective Date")}</th>
              <th className="py-2 px-2.5">{$ui("Status Type")}</th>
              <th className="py-2 px-2.5">{$ui("Employee Code")}</th>
              <th className="py-2 px-2.5">{$ui("Employee Name")}</th>
              <th className="py-2 px-2.5">{$ui("Division")}</th>
              <th className="py-2 px-2.5">{$ui("Department")}</th>
              <th className="py-2 px-2.5">{$ui("Position")}</th>
              <th className="py-2 px-2.5">{$ui("Business Unit")}</th>
              <th className="py-2 px-2.5">{$ui("Site")}</th>
              <th className="py-2 px-2.5">{$ui("Contract Type")}</th>
              <th className="py-2 px-2.5">{$ui("Contract Date")}</th>
              <th className="py-2 px-2.5">{$ui("Employee Level")}</th>
              <th className="py-2 px-2.5">{$ui("Employee Type")}</th>
              <th className="py-2 px-2.5">{$ui("Supervisor")}</th>
              <th className="py-2 px-2.5">{$ui("Salary")}</th>
              <th className="py-2 px-2.5">{$ui("Salary After Probation")}</th>
              <th className="py-2 px-2.5">{$ui("Remark")}</th>
              <th className="py-2 px-2.5">{$ui("Status")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {parsedRows.map((r) => (
              <tr
                key={r.rowNumber}
                className={`text-xs ${
                  r.isValid ? "hover:bg-accent" : r.isDuplicate ? "bg-amber-50/40 hover:bg-amber-50/60" : "bg-rose-50/50 hover:bg-rose-50"
                }`}
              >
                <td className="py-2 px-2.5 text-center text-muted-foreground">{r.rowNumber}</td>
                <td className="py-2 px-2.5">
                  {r.isValid ? (
                    <span className="text-emerald-600 font-semibold text-[11px] flex items-center gap-1">
                      <i className="ri-checkbox-circle-fill" />{$ui("Ready")}</span>
                  ) : r.isDuplicate ? (
                    <span className="text-amber-600 font-semibold text-[11px] flex items-center gap-1" title={$ui("Record already exists")}>
                      <i className="ri-time-line" />{$ui("Already Exists")}</span>
                  ) : (
                    <span
                      className="text-rose-600 font-semibold text-[11px] flex items-center gap-1"
                      title={r.errors.join("; ")}
                    >
                      <i className="ri-error-warning-fill" />
                      {r.errors[0]}
                    </span>
                  )}
                </td>
                <td className="py-2 px-2.5">{r.effectiveDate}</td>
                <td className="py-2 px-2.5 font-medium">{r.statusType}</td>
                <td className="py-2 px-2.5 font-mono text-[11px]">{r.employeeCode}</td>
                <td className="py-2 px-2.5 font-semibold text-foreground">{r.employeeName}</td>
                <td className="py-2 px-2.5">{r.division}</td>
                <td className="py-2 px-2.5 font-medium">{r.department}</td>
                <td className="py-2 px-2.5">{r.position}</td>
                <td className="py-2 px-2.5">{r.bu}</td>
                <td className="py-2 px-2.5">{r.site}</td>
                <td className="py-2 px-2.5">{r.contractType}</td>
                <td className="py-2 px-2.5 text-[11px]">{r.contractDate}</td>
                <td className="py-2 px-2.5">{r.employeeLevel}</td>
                <td className="py-2 px-2.5">{r.employeeType}</td>
                <td className="py-2 px-2.5">{r.supervisor}</td>
                <td className="py-2 px-2.5 font-mono">{r.salary}</td>
                <td className="py-2 px-2.5 font-mono">{r.salaryAfterProbation}</td>
                <td className="py-2 px-2.5 max-w-[150px] truncate" title={r.remarks}>{r.remarks || "—"}</td>
                <td className="py-2 px-2.5">
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                    {r.status || $ui("Recorded")}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

    </div>
  );
};
