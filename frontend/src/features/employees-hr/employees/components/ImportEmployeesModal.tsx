import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "@/components/Toast";
import type { ImportEmployeesModalProps, ParsedEmployeeRow, ColumnMappingState } from "./import/types";
import { downloadEmployeeTemplate, scanSpreadsheetFile, transformRowsWithMapping } from "./import/excelUtils";
import { detectColumnMappings, extractColumnSampleValues } from "./import/columnMatcher";
import { commitEmployeeImport } from "./import/importActions";
import { ImportDropzone } from "./import/ImportDropzone";
import { ImportColumnMapper } from "./import/ImportColumnMapper";
import { ImportPreviewTable } from "./import/ImportPreviewTable";
import { ImportRowEditModal } from "./import/ImportRowEditModal";
import { api } from "@/shared/lib/apiClient";
import { validateImportedEmployees, type ExistingImportEmployee } from "./import/importValidation";

type ImportStep = "upload" | "mapping" | "preview";

export const ImportEmployeesModal = memo(function ImportEmployeesModal({
  isOpen,
  branches = [],
  actorName = "Admin",
  roleName = "Staff",
  onClose,
  onSuccess,
}: ImportEmployeesModalProps) {
  const $ui = useAppUiText();
  const [step, setStep] = useState<ImportStep>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [detectedHeaders, setDetectedHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);
  const [sampleValues, setSampleValues] = useState<Record<string, string>>({});
  const [mapping, setMapping] = useState<ColumnMappingState>({});
  const [parsedRows, setParsedRows] = useState<ParsedEmployeeRow[]>([]);
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [editingRow, setEditingRow] = useState<ParsedEmployeeRow | null>(null);
  const [existingEmployees, setExistingEmployees] = useState<ExistingImportEmployee[]>([]);

  if (!isOpen) return null;

  const handleDownload = () => downloadEmployeeTemplate(branches);

  const handleFileSelected = async (f: File) => {
    setFile(f);
    setStep("upload");
    setParsedRows([]);
    setRawRows([]);
    setDetectedHeaders([]);
    setMapping({});
    setSampleValues({});
    setScanning(true);
    try {
      const { headers, rawRows: rows } = await scanSpreadsheetFile(f);
      if (headers.length === 0 || rows.length === 0) return;

      const samples = extractColumnSampleValues(rows, headers);
      const autoMapping = detectColumnMappings(headers);

      setDetectedHeaders(headers);
      setRawRows(rows);
      setSampleValues(samples);
      setMapping(autoMapping);

      const existing = await api.get<ExistingImportEmployee[]>("/employees/directory?limit=10000");
      setExistingEmployees(existing || []);
      const parsed = transformRowsWithMapping(rows, autoMapping);
      setParsedRows(validateImportedEmployees(parsed, existing || []));
      setStep("mapping");
      toast(appUiText("File Scanned"), appUiText("Detected {{value0}} columns and {{value1}} rows.", { value0: (headers.length), value1: (rows.length) }), "success");
    } catch (err) {
      console.error(err);
      toast(appUiText("Scan Failed"), appUiText("Could not scan spreadsheet."), "error");
    } finally {
      setScanning(false);
    }
  };

  const handleUpdateMapping = (fieldKey: string, headerName: string) => {
    const updated = { ...mapping, [fieldKey]: headerName };
    setMapping(updated);
    setParsedRows(validateImportedEmployees(transformRowsWithMapping(rawRows, updated), existingEmployees));
  };

  const handleResetAutoMatch = () => {
    const autoMapping = detectColumnMappings(detectedHeaders);
    setMapping(autoMapping);
    setParsedRows(validateImportedEmployees(transformRowsWithMapping(rawRows, autoMapping), existingEmployees));
    toast(appUiText("Reset"), appUiText("Restored auto-detected column matches."), "info");
  };

  const handleSaveEditedRow = (updated: ParsedEmployeeRow) => {
    setParsedRows((prev) =>
      validateImportedEmployees(prev.map((r) => (r.rowNumber === updated.rowNumber ? updated : r)), existingEmployees)
    );
    toast(appUiText("Row Updated"), appUiText("Updated details for {{value0}}", { value0: (updated.fullName) }), "success");
  };

  const handleCommit = async () => {
    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      toast(appUiText("No Valid Records"), appUiText("No records passed validation."), "error");
      return;
    }
    setImporting(true);
    try {
      await commitEmployeeImport({
        validRows,
        actorName,
        roleName,
        fileName: file?.name,
        onSuccess,
        onClose,
      });
    } catch (err: any) {
      console.error("Import error:", err);
      toast(appUiText("Import Failed"), err?.message || appUiText("Could not insert records."), "error");
    } finally {
      setImporting(false);
    }
  };

  const validCount = parsedRows.filter((r) => r.isValid).length;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-3 backdrop-blur-xs animate-in fade-in duration-150 sm:p-4">
      <div role="dialog" aria-modal="true" aria-label={$ui("Import Employees")} className="bg-white rounded-2xl max-w-7xl w-full max-h-[94dvh] flex flex-col shadow-2xl border border-border overflow-hidden text-xs">
        {/* Header */}
        <div className="px-6 py-5 border-b border-border flex flex-wrap gap-3 items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-sm shadow-2xs">
              <i className="ri-file-excel-2-line text-base" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground text-sm">{$ui("Import Employees")}{" · "}{step === "upload" ? $ui("Upload File") : step === "mapping" ? $ui("Column Mapping") : $ui("Preview & Verify")}
              </h3>
              <p className="text-[11px] text-muted-foreground">{$ui("Import new employees. Existing Employee IDs are rejected.")}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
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

        {/* Step Indicator */}
        <div className="px-5 py-3 bg-muted border-b border-border flex items-center gap-4 overflow-x-auto shrink-0 text-xs font-medium text-muted-foreground">
          <span className={`flex items-center gap-1.5 ${step === "upload" ? "text-primary dark:text-[#7ba3d4] font-semibold" : ""}`}>
            <span className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700 text-[10px] flex items-center justify-center">1</span><span className="sm:hidden">{$ui("Upload")}</span><span className="hidden sm:inline">{$ui("Upload Spreadsheet")}</span></span>
          <i className="ri-arrow-right-s-line text-muted-foreground" />
          <span className={`flex items-center gap-1.5 ${step === "mapping" ? "text-primary dark:text-[#7ba3d4] font-semibold" : ""}`}>
            <span className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700 text-[10px] flex items-center justify-center">2</span><span className="sm:hidden">{$ui("Map")}</span><span className="hidden sm:inline">{$ui("Scan & Map Columns")}</span></span>
          <i className="ri-arrow-right-s-line text-muted-foreground" />
          <span className={`flex items-center gap-1.5 ${step === "preview" ? "text-primary dark:text-[#7ba3d4] font-semibold" : ""}`}>
            <span className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700 text-[10px] flex items-center justify-center">3</span><span className="sm:hidden">{$ui("Review")}</span><span className="hidden sm:inline">{$ui("Preview & Confirm")}</span></span>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-4">
          {step === "upload" && (
            <ImportDropzone file={file} onFileSelected={handleFileSelected} />
          )}

          {scanning && (
            <div className="py-6 text-center">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">{$ui("Scanning spreadsheet headers and rows...")}</p>
            </div>
          )}

          {step === "mapping" && (
            <>
            <ImportColumnMapper
              detectedHeaders={detectedHeaders}
              sampleValues={sampleValues}
              mapping={mapping}
              onUpdateMapping={handleUpdateMapping}
              onResetAutoMatch={handleResetAutoMatch}
            />
            </>
          )}

          {step === "preview" && (
            <ImportPreviewTable
              rows={parsedRows}
              onEditRow={(row) => setEditingRow(row)}
            />
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-border bg-white flex flex-wrap gap-3 items-center justify-between shrink-0">
          <div>
            {step === "mapping" && (
              <button
                type="button"
                onClick={() => setStep("upload")}
                className="px-3 py-1.5 text-xs text-foreground hover:bg-slate-200/60 rounded transition-colors cursor-pointer"
              >{"← "}{$ui("Choose Different File")}</button>
            )}
            {step === "preview" && (
              <button
                type="button"
                onClick={() => setStep("mapping")}
                className="px-3 py-1.5 text-xs text-foreground hover:bg-slate-200/60 rounded transition-colors cursor-pointer"
              >{"← "}{$ui("Back to Column Mapping")}</button>
            )}
            {step === "upload" && (
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 text-xs text-foreground hover:bg-slate-200/60 rounded transition-colors cursor-pointer"
              >{$ui("Cancel")}</button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step === "mapping" && (
              <button
                type="button"
                onClick={() => setStep("preview")}
                className="px-4 py-1.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-medium rounded shadow-2xs transition-colors cursor-pointer"
              >{$ui("Review & Preview (")}{parsedRows.length}{" "}{$ui("Rows)")}{" →"}</button>
            )}

            {step === "preview" && (
              <button
                type="button"
                onClick={handleCommit}
                disabled={importing || validCount === 0}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-medium rounded shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {importing ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{$ui("Importing...")}</span>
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

      {/* Row Edit Modal */}
      <ImportRowEditModal
        row={editingRow}
        branches={branches}
        isOpen={Boolean(editingRow)}
        onClose={() => setEditingRow(null)}
        onSaveRow={handleSaveEditedRow}
      />
    </div>,
    document.body
  );
});
