import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "@/components/Toast";
import { utils as xlsxUtils, writeFile as xlsxWriteFile } from "xlsx";
import { scanSpreadsheetFile } from "@/features/employees-hr/employees/components/import/excelUtils";
import { ImportDropzone } from "@/features/employees-hr/employees/components/import/ImportDropzone";
import { parseMovementRows, type ParsedMovementRow } from "./import/importChangeStatusParser";
import { ImportChangeStatusPreview } from "./import/ImportChangeStatusPreview";
import { buildImportBulkRows, loadFreshEmployeesById, useImportChangeStatus } from "./import/useImportChangeStatus";
import { validateMovementRecordsBulk } from "../services/movementService";
import type { EmployeeMovement } from "../types";

interface ImportChangeStatusModalProps {
  isOpen: boolean;
  employees: any[];
  branches: { id: string; name: string }[];
  workLocations?: { id: string; name: string; branch_id?: string }[];
  movements?: EmployeeMovement[];
  onClose: () => void;
  onSuccess?: () => void;
}

// Bulk validate/commit round-trips scale with row count (each row does several DB checks), so a
// large import can legitimately take tens of seconds. Ticking this counter up keeps the wait from
// reading as a frozen/stuck UI, since the spinner alone gives no sense that progress is happening.
function useElapsedSeconds(active: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!active) {
      setSeconds(0);
      return;
    }
    const start = Date.now();
    const id = window.setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return seconds;
}

export const ImportChangeStatusModal = memo(function ImportChangeStatusModal({
  isOpen,
  employees,
  branches,
  workLocations = [],
  movements = [],
  onClose,
  onSuccess,
}: ImportChangeStatusModalProps) {
  const $ui = useAppUiText();
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedMovementRow[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [step, setStep] = useState<"upload" | "preview">("upload");

  const { isImporting, commitImport, failedRows } = useImportChangeStatus({
    branches,
    workLocations,
    employees,
    movements,
    onSuccess,
    onClose,
  });

  const validatingSeconds = useElapsedSeconds(isValidating);
  const importingSeconds = useElapsedSeconds(isImporting);

  if (!isOpen) return null;

  const handleDownloadTemplate = async () => {
    const emp0 = employees[0];
    const currentSalary = emp0?.contract_rate ?? emp0?.basic_salary;
    const formatSalary = (value: unknown, frequency?: string) => {
      if (value === null || value === undefined || value === "") return "—";
      const amount = Number(value);
      return Number.isFinite(amount) ? `$${amount.toFixed(2)} (${frequency || "Monthly"})` : "—";
    };
    const sampleRows = [
      {
        "No": 1,
        "Effective date": "19/02/2025",
        "Status Type": "Promotion",
        "Employee Code": emp0?.employee_code || "EMP001",
        "Employee Name": emp0 ? `${emp0.last_name || ""} ${emp0.first_name || ""}`.trim() || emp0.display_name : "Chea Tiengchanvathna",
        "Division": emp0?.division || "—",
        "Department": emp0?.department || "—",
        "Position": emp0?.position || emp0?.role || "—",
        "Business Unit": emp0?.branches?.name || emp0?.bu_full_name || branches[0]?.name || "—",
        "Site": emp0?.work_locations?.name || emp0?.site || workLocations[0]?.name || "—",
        "Contract Type": emp0?.contract_type || "—",
        "Contract Date": "19/02/2025 - 19/02/2027",
        "Employee Level": emp0?.employee_level || "—",
        "Employee Type": emp0?.employment_type || "—",
        "Supervisor": emp0?.line_manager || emp0?.supervisor || "—",
        "Head of Div. / Depart.": emp0?.head_of_department || "—",
        "Salary": formatSalary(currentSalary, emp0?.contract_rate_frequency),
        "Salary After Probation": formatSalary(emp0?.contract_rate_after, emp0?.contract_rate_after_frequency),
        "Remark": "Promotion",
        "Status": "Recorded",
      },
    ];

    const ws = xlsxUtils.json_to_sheet(sampleRows);
    const wb = xlsxUtils.book_new();
    xlsxUtils.book_append_sheet(wb, ws, "Change Status Template");
    xlsxWriteFile(wb, "employee_change_status_import_template.xlsx");
    toast(appUiText("Template Downloaded"), appUiText("Sample import template downloaded."), "success");
  };

  // Runs the same reference-resolution the server will run at commit, so a row that would
  // actually be rejected (e.g. an ambiguous or unresolvable work location) is caught here and
  // moved to Needs Review instead of silently staying "Ready" until the user clicks Import.
  const validateAgainstServer = async (parsed: ParsedMovementRow[]) => {
    const candidates = parsed.filter((r) => r.isValid && r.matchedEmployee && !r.isDuplicate);
    if (candidates.length === 0) return;
    setIsValidating(true);
    try {
      const freshById = await loadFreshEmployeesById();
      const rows = buildImportBulkRows(candidates, { branches, workLocations, employees, movements, freshById });
      const results = await validateMovementRecordsBulk(rows);
      const failures = new Map(results.filter((r) => !r.ok).map((r) => [r.rowNumber, r.message || "This row cannot be imported as-is"]));
      if (failures.size === 0) return;
      setParsedRows((current) =>
        current.map((row) => (failures.has(row.rowNumber)
          ? { ...row, isValid: false, errors: [failures.get(row.rowNumber)!, ...row.errors] }
          : row))
      );
    } catch (err) {
      console.error("Change status pre-import validation failed:", err);
    } finally {
      setIsValidating(false);
    }
  };

  const processSpreadsheet = async (uploadedFile: File) => {
    setFile(uploadedFile);
    setIsScanning(true);
    try {
      const { rawRows } = await scanSpreadsheetFile(uploadedFile);
      if (!rawRows || rawRows.length === 0) {
        setIsScanning(false);
        return;
      }

      const parsed = parseMovementRows(rawRows, employees, movements);
      setParsedRows(parsed);
      setStep("preview");
      const valid = parsed.filter((p) => p.isValid && !p.isDuplicate).length;
      const dupes = parsed.filter((p) => p.isDuplicate).length;
      toast(
        appUiText("Spreadsheet Scanned"),
        appUiText("Parsed {{value0}} rows ({{value1}} ready to import{{value2}}).", { value0: (parsed.length), value1: (valid), value2: (dupes > 0 ? `, ${dupes} existing skipped` : "") }),
        "info"
      );
      void validateAgainstServer(parsed);
    } catch (err) {
      console.error("Spreadsheet scan error:", err);
      toast(appUiText("Read Failed"), appUiText("Failed to parse the uploaded file."), "error");
    } finally {
      setIsScanning(false);
    }
  };

  const resetFile = () => {
    setStep("upload");
    setFile(null);
    setParsedRows([]);
  };

  const validCount = parsedRows.filter((r) => r.isValid && !r.isDuplicate).length;
  const invalidCount = parsedRows.length - validCount;
  const failedRowList = parsedRows.filter((r) => failedRows.has(r.rowNumber));

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-3 backdrop-blur-xs animate-in fade-in duration-150 sm:p-4">
      <div role="dialog" aria-modal="true" aria-label={$ui("Import Employee Change Status")} className="bg-white rounded-2xl max-w-7xl w-full max-h-[94dvh] flex flex-col shadow-2xl border border-border overflow-hidden text-xs">
        <div className="px-6 py-5 border-b border-border flex flex-wrap gap-3 items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-sm shadow-2xs">
              <i className="ri-file-excel-2-line text-base" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground text-sm">
                {$ui("Import Employee Change Status")}{" · "}{step === "upload" ? $ui("Upload File") : $ui("Preview & Verify")}
              </h3>
              <p className="text-[11px] text-muted-foreground">{$ui("Upload spreadsheet (.xlsx, .csv). Existing records are automatically skipped.")}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-input hover:border-primary text-primary dark:text-[#7ba3d4] text-xs font-medium rounded shadow-2xs transition-colors cursor-pointer"
            >
              <i className="ri-download-2-line text-xs" />
              <span>{$ui("Template (.xlsx)")}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={$ui("Close import")}
              className="w-7 h-7 rounded text-muted-foreground hover:text-foreground hover:bg-accent flex items-center justify-center transition-colors cursor-pointer"
            >
              <i className="ri-close-line text-base" />
            </button>
          </div>
        </div>

        <div className="px-5 py-3 bg-muted border-b border-border flex items-center gap-4 overflow-x-auto shrink-0 text-xs font-medium text-muted-foreground">
          <span className={`flex items-center gap-1.5 ${step === "upload" ? "text-primary dark:text-[#7ba3d4] font-semibold" : ""}`}>
            <span className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700 text-[10px] flex items-center justify-center">1</span>
            <span className="sm:hidden">{$ui("Upload")}</span><span className="hidden sm:inline">{$ui("Upload Spreadsheet")}</span>
          </span>
          <i className="ri-arrow-right-s-line text-muted-foreground" />
          <span className={`flex items-center gap-1.5 ${step === "preview" ? "text-primary dark:text-[#7ba3d4] font-semibold" : ""}`}>
            <span className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700 text-[10px] flex items-center justify-center">2</span>
            <span className="sm:hidden">{$ui("Review")}</span><span className="hidden sm:inline">{$ui("Preview & Confirm")}</span>
          </span>
          {isValidating && (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <div className="w-3 h-3 border-2 border-muted-foreground border-t-transparent rounded-full animate-spin" />
              {$ui("Checking rows against the server...")}{" "}({validatingSeconds}s)
            </span>
          )}
        </div>

        <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-4">
          {step === "upload" && (
            <ImportDropzone
              file={file}
              onFileSelected={processSpreadsheet}
              accept=".xlsx,.xls,.csv"
              supportText={$ui("Supports .csv, .xlsx, .xls")}
            />
          )}

          {isScanning && (
            <div className="py-6 text-center">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">{$ui("Scanning spreadsheet headers and rows...")}</p>
            </div>
          )}

          {step === "preview" && (
            <ImportChangeStatusPreview
              fileName={file?.name}
              parsedRows={parsedRows}
              validCount={validCount}
              invalidCount={invalidCount}
              failedRows={failedRows}
            />
          )}
        </div>

        <div className="px-5 py-4 border-t border-border bg-white flex flex-wrap gap-3 items-center justify-between shrink-0">
          <div>
            {step === "upload" ? (
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 text-xs text-foreground hover:bg-slate-200/60 rounded transition-colors cursor-pointer"
              >{$ui("Cancel")}</button>
            ) : (
              <button
                type="button"
                onClick={resetFile}
                className="px-3 py-1.5 text-xs text-foreground hover:bg-slate-200/60 rounded transition-colors cursor-pointer"
              >{"← "}{$ui("Choose Different File")}</button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step === "preview" && failedRows.size > 0 && (
              <button
                type="button"
                onClick={() => commitImport(failedRowList)}
                disabled={isImporting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-rose-300 hover:border-rose-400 text-rose-700 text-xs font-medium rounded shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <i className="ri-refresh-line text-xs" />
                <span>{$ui("Retry Failed Rows (")}{failedRows.size}{")"}</span>
              </button>
            )}
            {step === "preview" && (
              <button
                type="button"
                onClick={() => commitImport(parsedRows)}
                disabled={validCount === 0 || isImporting}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-medium rounded shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isImporting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{$ui("Importing...")}{" "}({importingSeconds}s)</span>
                  </>
                ) : (
                  <>
                    <i className="ri-check-double-line text-xs" />
                    <span>{$ui("Confirm & Import (")}{validCount}{" "}{$ui("Valid)")}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
});
