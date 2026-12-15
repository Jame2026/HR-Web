import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useMemo, useState } from "react";
import type { ParsedMovementRow } from "./importChangeStatusParser";

interface ImportChangeStatusPreviewProps {
  fileName?: string;
  parsedRows: ParsedMovementRow[];
  validCount: number;
  invalidCount: number;
  failedRows?: Map<number, string>;
}

interface ReviewEmployee {
  name: string;
  code: string;
  rowCount: number;
  reason: string;
}

function reviewReasonFor(row: ParsedMovementRow): string {
  if (row.conflict) {
    const recorderSuffix = row.conflict.recordedBy !== "—" ? ` (recorded by ${row.conflict.recordedBy})` : "";
    return `Already exists: "${row.conflict.title}" effective ${row.conflict.effectiveDate}${recorderSuffix}`;
  }
  return row.errors[0] || "Needs review";
}

function previewRowClass(row: ParsedMovementRow, failReason?: string): string {
  if (failReason) return "bg-rose-50/70 dark:bg-rose-950/30";
  if (row.isValid) return "hover:bg-accent";
  if (row.isDuplicate) return "bg-amber-50/40 hover:bg-amber-50/60";
  return "bg-rose-50/40 dark:bg-rose-950/20";
}

function PreviewValidationBadge({
  row,
  readyLabel,
  existsLabel,
  failedLabel,
  failReason,
}: Readonly<{ row: ParsedMovementRow; readyLabel: string; existsLabel: string; failedLabel: string; failReason?: string }>) {
  if (failReason) {
    return (
      <span
        className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-rose-100 text-rose-800 border border-rose-300"
        title={failReason}
      >
        {failedLabel}
      </span>
    );
  }
  if (row.isValid) {
    return (
      <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
        {readyLabel}
      </span>
    );
  }
  if (row.isDuplicate) {
    return (
      <span
        className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-amber-50 text-amber-700 border border-amber-200"
        title={reviewReasonFor(row)}
      >
        {existsLabel}
      </span>
    );
  }
  return (
    <span
      className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-rose-50 text-rose-700 border border-rose-200"
      title={row.errors.join("; ")}
    >
      {row.errors[0]}
    </span>
  );
}

export const ImportChangeStatusPreview: React.FC<ImportChangeStatusPreviewProps> = ({
  fileName,
  parsedRows,
  validCount,
  invalidCount,
  failedRows,
}) => {
  const $ui = useAppUiText();
  const [showReviewOnly, setShowReviewOnly] = useState(false);
  const [showReviewList, setShowReviewList] = useState(false);

  const reviewEmployees = useMemo<ReviewEmployee[]>(() => {
    const byName = new Map<string, ReviewEmployee>();
    parsedRows.filter((r) => !r.isValid).forEach((r) => {
      const key = `${r.employeeCode}|${r.employeeName}`;
      const existing = byName.get(key);
      if (existing) {
        existing.rowCount += 1;
      } else {
        byName.set(key, { name: r.employeeName, code: r.employeeCode, rowCount: 1, reason: reviewReasonFor(r) });
      }
    });
    return Array.from(byName.values());
  }, [parsedRows]);

  const visibleRows = showReviewOnly ? parsedRows.filter((r) => !r.isValid) : parsedRows;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-muted rounded border border-border">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-foreground">{$ui("Total:")}<strong className="text-foreground">{parsedRows.length}</strong></span>
          <span className="font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
            <i className="ri-checkbox-circle-fill text-xs" />{$ui("Ready:")}<strong>{validCount}</strong>
          </span>
          {invalidCount > 0 && (
            <button
              type="button"
              onClick={() => setShowReviewList((v) => !v)}
              className="font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1 cursor-pointer hover:underline"
              title={$ui("Show which employees need review")}
            >
              <i className="ri-error-warning-fill text-xs" />{$ui("Needs Review:")}<strong>{invalidCount}</strong>
              <i className={`ri-arrow-${showReviewList ? "up" : "down"}-s-line text-sm`} />
            </button>
          )}
          {invalidCount > 0 && (
            <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showReviewOnly}
                onChange={(e) => setShowReviewOnly(e.target.checked)}
                className="cursor-pointer"
              />
              {$ui("Show review rows only")}
            </label>
          )}
        </div>
        {fileName && <span className="text-[11px] text-muted-foreground">{fileName}</span>}
      </div>

      {showReviewList && invalidCount > 0 && (
        <div className="border border-rose-200 bg-rose-50/40 dark:bg-rose-950/20 rounded p-2.5 max-h-40 overflow-y-auto space-y-1.5">
          <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">
            {$ui("Employees that need review ({{value0}})", { value0: (reviewEmployees.length) })}
          </p>
          <ul className="space-y-1">
            {reviewEmployees.map((e) => (
              <li key={`${e.code}-${e.name}`} className="text-[11px] text-foreground flex flex-wrap items-baseline gap-x-1.5">
                <span className="font-semibold">{e.name}</span>
                <span className="text-muted-foreground font-mono">#{e.code}</span>
                {e.rowCount > 1 && (
                  <span className="text-muted-foreground">{$ui("({{value0}} rows)", { value0: (e.rowCount) })}</span>
                )}
                <span className="text-rose-600 dark:text-rose-400">{"— "}{e.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="border border-border rounded overflow-hidden">
        <section
          className="overflow-x-auto max-h-64"
          aria-label={$ui("Preview & Verify")}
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
              {visibleRows.map((r) => {
                const failReason = failedRows?.get(r.rowNumber);
                return (
                  <tr key={r.rowNumber} className={previewRowClass(r, failReason)}>
                    <td className="p-2 text-center text-muted-foreground font-mono">#{r.rowNumber}</td>
                    <td className="p-2">
                      <PreviewValidationBadge
                        row={r}
                        readyLabel={$ui("Ready")}
                        existsLabel={$ui("Already Exists")}
                        failedLabel={$ui("Failed")}
                        failReason={failReason}
                      />
                    </td>
                    <td className="p-2">{r.effectiveDate}</td>
                    <td className="p-2 font-medium">{r.statusType}</td>
                    <td className="p-2 font-mono text-[11px]">{r.employeeCode}</td>
                    <td className="p-2 font-semibold text-foreground">
                      {r.employeeName}
                      {failReason && (
                        <div className="font-normal text-[10px] text-rose-700 dark:text-rose-400 whitespace-normal max-w-[220px]">
                          <i className="ri-error-warning-line" />{" "}{failReason}
                        </div>
                      )}
                      {r.conflict && (
                        <div className="font-normal text-[10px] text-amber-700 dark:text-amber-400 whitespace-normal max-w-[220px]">
                          <i className="ri-eye-line" />{" "}
                          {$ui("Existing: \"{{value0}}\" on {{value1}}{{value2}}", {
                            value0: (r.conflict.title),
                            value1: (r.conflict.effectiveDate),
                            value2: (r.conflict.recordedBy !== "—" ? ` — ${r.conflict.recordedBy}` : ""),
                          })}
                        </div>
                      )}
                    </td>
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
                );
              })}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
};
