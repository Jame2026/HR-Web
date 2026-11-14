import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState, useRef } from "react";
import { toast } from "@/components/Toast";
import { utils as xlsxUtils, writeFile as xlsxWriteFile } from "xlsx";
import { scanSpreadsheetFile } from "@/features/employees-hr/employees/components/import/excelUtils";
import { parseMovementRows, type ParsedMovementRow } from "./import/importChangeStatusParser";
import { ImportChangeStatusPreview } from "./import/ImportChangeStatusPreview";
import { useImportChangeStatus } from "./import/useImportChangeStatus";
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
  const [step, setStep] = useState<"upload" | "preview">("upload");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { isImporting, commitImport } = useImportChangeStatus({
    branches,
    workLocations,
    onSuccess,
    onClose,
  });

  if (!isOpen) return null;

  const handleDownloadTemplate = async () => {
    const emp0 = employees[0];
    const sampleRows = [
      {
        "No": 1,
        "Effective date": "19/02/2025",
        "Status Type": "Join",
        "Employee Code": emp0?.employee_code || "EMP001",
        "Employee Name": emp0 ? `${emp0.last_name || ""} ${emp0.first_name || ""}`.trim() || emp0.display_name : "Chea Tiengchanvathna",
        "Division": emp0?.division || "HR & ADMIN",
        "Department": emp0?.department || "HR & ADMIN",
        "Position": emp0?.role || "HR & Admin Officer",
        "Business Unit": branches[0]?.name || "Main BU",
        "Site": workLocations[0]?.name || "Main Office",
        "Contract Type": emp0?.contract_type || "FDC",
        "Contract Date": "19/02/2025 - 19/02/2027",
        "Employee Level": emp0?.employee_level || "Officer",
        "Employee Type": emp0?.employment_type || "Full Time",
        "Supervisor": "Pin Pisey",
        "Salary": "$500.00 (Monthly)",
        "Salary After Probation": "$600.00 (Monthly)",
        "Remark": "Join Status",
        "Status": "Recorded",
      },
    ];

    const ws = xlsxUtils.json_to_sheet(sampleRows);
    const wb = xlsxUtils.book_new();
    xlsxUtils.book_append_sheet(wb, ws, "Change Status Template");
    xlsxWriteFile(wb, "employee_change_status_import_template.xlsx");
    toast(appUiText("Template Downloaded"), appUiText("Sample import template downloaded."), "success");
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
    } catch (err) {
      console.error("Spreadsheet scan error:", err);
      toast(appUiText("Read Failed"), appUiText("Failed to parse the uploaded file."), "error");
    } finally {
      setIsScanning(false);
    }
  };

  const validCount = parsedRows.filter((r) => r.isValid && !r.isDuplicate).length;
  const invalidCount = parsedRows.length - validCount;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto animate-in fade-in-50">
      <div className="bg-white border border-border rounded-none shadow-2xl w-full max-w-4xl overflow-hidden my-auto flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-primary/10 text-primary flex items-center justify-center">
              <i className="ri-upload-cloud-2-line text-lg" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">{$ui("Import Employee Change Statuses")}</h2>
              <p className="text-[11px] text-muted-foreground">{$ui("Upload spreadsheet (.xlsx, .csv). Existing records are automatically skipped.")}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="w-7 h-7 rounded border border-border text-muted-foreground hover:text-foreground hover:bg-accent flex items-center justify-center cursor-pointer">
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-5 text-xs">
          {step === "upload" ? (
            <div className="space-y-4">
              <div onClick={() => fileInputRef.current?.click()} className="border-2 border-dashed border-input hover:border-primary rounded-lg p-10 text-center cursor-pointer transition-colors bg-muted hover:bg-primary/2">
                <input ref={fileInputRef} type="file" accept=".xlsx, .xls, .csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) processSpreadsheet(f); }} />
                <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto mb-3">
                  <i className="ri-file-excel-2-line text-2xl" />
                </div>
                <h3 className="font-semibold text-foreground text-sm">{isScanning ? $ui("Scanning file...") : $ui("Click or drag spreadsheet here")}</h3>
                <p className="text-xs text-muted-foreground mt-1">{$ui("Supports .xlsx, .xls, or .csv exported from the Change Statuses list")}</p>
              </div>

              <div className="flex items-center justify-between p-3.5 bg-sky-50/60 border border-sky-200/80 rounded">
                <div className="flex items-center gap-2">
                  <i className="ri-information-line text-sky-600 text-base" />
                  <span className="text-foreground text-xs">{$ui("Need a formatted template with all required columns?")}</span>
                </div>
                <button type="button" onClick={handleDownloadTemplate} className="px-3 py-1.5 rounded bg-white border border-sky-300 text-sky-700 hover:bg-sky-50 font-medium text-xs flex items-center gap-1.5 cursor-pointer shadow-2xs">
                  <i className="ri-download-2-line" />
                  <span>{$ui("Download Sample Template")}</span>
                </button>
              </div>
            </div>
          ) : (
            <ImportChangeStatusPreview
              fileName={file?.name}
              parsedRows={parsedRows}
              validCount={validCount}
              invalidCount={invalidCount}
              onReset={() => { setStep("upload"); setFile(null); setParsedRows([]); }}
            />
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-border flex items-center justify-between bg-muted">
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded border border-input hover:bg-accent text-foreground text-xs font-medium cursor-pointer">{$ui("Cancel")}</button>
          {step === "preview" && (
            <button type="button" disabled={validCount === 0 || isImporting} onClick={() => commitImport(parsedRows)} className="px-5 py-1.5 rounded bg-primary hover:bg-[#1e3066] text-primary-foreground text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs">
              {isImporting ? <> <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> <span>{$ui("Importing Records...")}</span> </> : <> <i className="ri-check-line text-sm" /> <span>{$ui("Confirm & Import (")}{validCount}{" "}{$ui("Records)")}</span> </>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
