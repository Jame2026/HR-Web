import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ParsedEmployeeRow } from "./types";

interface ImportPreviewTableProps {
  rows: ParsedEmployeeRow[];
  onEditRow?: (row: ParsedEmployeeRow) => void;
}

export const ImportPreviewTable = memo(function ImportPreviewTable({
  rows,
  onEditRow,
}: ImportPreviewTableProps) {
  const $ui = useAppUiText();
  const validCount = rows.filter((r) => r.isValid).length;
  const invalidCount = rows.length - validCount;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between p-2.5 bg-muted rounded border border-border">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-foreground">{$ui("Total:")}<strong className="text-foreground">{rows.length}</strong>
          </span>
          <span className="font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
            <i className="ri-checkbox-circle-fill text-xs" />{$ui("Ready:")}<strong>{validCount}</strong>
          </span>
          {invalidCount > 0 && (
            <span className="font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1">
              <i className="ri-error-warning-fill text-xs" />{$ui("Needs Review:")}<strong>{invalidCount}</strong>
            </span>
          )}
        </div>
        <span className="text-[11px] text-muted-foreground">{$ui("Click \"Edit in Form\" to inspect any employee record")}</span>
      </div>

      <div className="border border-border rounded overflow-hidden">
        <div className="overflow-x-auto max-h-64">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="bg-muted sticky top-0 z-10 text-foreground font-semibold border-b border-border">
              <tr>
                <th className="p-2 whitespace-nowrap">{$ui("Status")}</th>
                <th className="p-2 whitespace-nowrap">{$ui("Row")}</th>
                <th className="p-2 whitespace-nowrap">{$ui("Full Name")}</th>
                <th className="p-2 whitespace-nowrap">{$ui("Khmer Name")}</th>
                <th className="p-2 whitespace-nowrap">{$ui("Gender")}</th>
                <th className="p-2 whitespace-nowrap">{$ui("Phone")}</th>
                <th className="p-2 whitespace-nowrap">{$ui("Email")}</th>
                <th className="p-2 whitespace-nowrap">{$ui("Business Unit")}</th>
                <th className="p-2 whitespace-nowrap">{$ui("Site")}</th>
                <th className="p-2 whitespace-nowrap">{$ui("Department")}</th>
                <th className="p-2 whitespace-nowrap">{$ui("Position")}</th>
                <th className="p-2 whitespace-nowrap">{$ui("Join Date")}</th>
                <th className="p-2 text-center whitespace-nowrap">{$ui("Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-white">
              {rows.map((r) => (
                <tr
                  key={r.rowNumber}
                  className={r.isValid ? "hover:bg-accent" : "bg-rose-50/40 dark:bg-rose-950/20"}
                >
                  <td className="p-2 whitespace-nowrap">
                    {r.isValid ? (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">{$ui("Ready")}</span>
                    ) : (
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer"
                        title={r.errors.join(", ")}
                        onClick={() => onEditRow?.(r)}
                      >
                        {r.errors[0]}
                      </span>
                    )}
                  </td>
                  <td className="p-2 text-muted-foreground font-mono">#{r.rowNumber}</td>
                  <td className="p-2 font-semibold text-foreground whitespace-nowrap">{r.fullName || "—"}</td>
                  <td className="p-2 text-foreground whitespace-nowrap">{r.khName || "—"}</td>
                  <td className="p-2 text-foreground whitespace-nowrap">{r.gender}</td>
                  <td className="p-2 text-foreground whitespace-nowrap font-mono">{r.phone || "—"}</td>
                  <td className="p-2 text-foreground whitespace-nowrap">{r.email || "—"}</td>
                  <td className="p-2 text-foreground whitespace-nowrap">{r.buName || "—"}</td>
                  <td className="p-2 text-foreground whitespace-nowrap">{r.siteName || "—"}</td>
                  <td className="p-2 text-foreground whitespace-nowrap">{r.department || "—"}</td>
                  <td className="p-2 text-foreground whitespace-nowrap">{r.position || "—"}</td>
                  <td className="p-2 text-foreground whitespace-nowrap">{r.joinDate || "—"}</td>
                  <td className="p-2 text-center whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onEditRow?.(r)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-white border border-input hover:border-primary text-primary dark:text-[#7ba3d4] shadow-2xs hover:bg-blue-50/50 transition-colors cursor-pointer"
                      title={$ui("Inspect and edit this employee record in full Employee Form")}
                    >
                      <i className="ri-edit-line text-[10px]" />
                      <span>{$ui("Edit in Form")}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});
