import { CheckIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useRef, memo } from "react";
import { read, downloadXlsx, utils } from "@/lib/xlsx";
import { toast } from "@/components/Toast";
import type { Position } from "../../types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onImport: (items: Array<{ name: string; status?: string; sort_order?: number }>) => Promise<boolean>;
  existingPositions?: Position[];
}

interface ParsedRow {
  rowNumber: number;
  name: string;
  status: "active" | "disabled";
  sort_order?: number;
  isValid: boolean;
  error?: string;
}

export const ImportPositionsModal = memo(function ImportPositionsModal({
  isOpen,
  onClose,
  onImport,
  existingPositions = [],
}: Props) {
  const $ui = useAppUiText();
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const sample = [
      { "Position Name": "Senior Software Engineer", "Status": "active" },
      { "Position Name": "HR Operations Specialist", "Status": "active" },
      { "Position Name": "Financial Controller", "Status": "active" },
    ];
    const ws = utils.json_to_sheet(sample);
    const wb = utils.book_new();
    utils.book_append_sheet(wb, ws, "Positions Template");
    downloadXlsx(wb, "positions_import_template.xlsx");
    toast(appUiText("Template downloaded"), "success");
  };

  const processFile = async (f: File) => {
    setFile(f);
    setParsing(true);
    setRows([]);
    try {
      const buffer = await f.arrayBuffer();
      const wb = await read(buffer);
      const rawJson = utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
      if (!rawJson?.length) return toast(appUiText("No data found in uploaded file"), "error");

      const existing = new Set(existingPositions.map((p) => (p.name || "").trim().toLowerCase()));
      const seen = new Set<string>();

      const parsed: ParsedRow[] = rawJson.map((r: any, i: number) => {
        const name = String(r["Position Name"] ?? r["Position"] ?? r["Name"] ?? r["Title"] ?? "").trim();
        const status = String(r["Status"] ?? "active").toLowerCase().includes("disab") ? "disabled" : "active";
        const sort = r["Sort Order"] ?? r["Order"] ?? i + 1;

        let isValid = true;
        let error = "";
        if (!name) { isValid = false; error = "Missing name"; }
        else if (seen.has(name.toLowerCase())) { isValid = false; error = "Duplicate in file"; }
        else if (existing.has(name.toLowerCase())) { isValid = false; error = "Already exists"; }
        else seen.add(name.toLowerCase());

        return { rowNumber: i + 1, name, status, sort_order: typeof sort === "number" ? sort : i + 1, isValid, error };
      });

      setRows(parsed);
      toast(appUiText("Scanned {{value0}} rows ({{value1}} valid)", { value0: (parsed.length), value1: (parsed.filter((r) => r.isValid).length) }), "info");
    } catch (err: any) {
      toast(err.message || appUiText("Failed to parse spreadsheet file"), "error");
    } finally {
      setParsing(false);
    }
  };

  const handleCommit = async () => {
    const valid = rows.filter((r) => r.isValid);
    if (!valid.length) return toast(appUiText("No valid rows to import"), "error");
    setImporting(true);
    try {
      const ok = await onImport(valid.map((r) => ({ name: r.name, status: r.status, sort_order: r.sort_order })));
      if (ok) { setFile(null); setRows([]); onClose(); }
    } finally {
      setImporting(false);
    }
  };

  const validCount = rows.filter((r) => r.isValid).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white w-full max-w-2xl rounded-2xl border border-border shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0088cc]/10 text-[#0088cc] flex items-center justify-center font-bold">
              <i className="ri-file-upload-line text-lg" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">{$ui("Import Positions")}</h3>
              <p className="text-[11px] text-muted-foreground">{$ui("Upload an Excel or CSV file to import positions in bulk")}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 cursor-pointer">
            <i className="ri-close-line text-base" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1 text-xs">
          <div className="flex items-center justify-between p-3 bg-muted rounded-xl border border-border">
            <span className="text-foreground">{$ui("Need the spreadsheet template?")}</span>
            <button type="button" onClick={handleDownloadTemplate} className="px-3 py-1.5 bg-white border border-input text-[#0088cc] font-semibold rounded-lg shadow-2xs hover:border-[#0088cc] cursor-pointer inline-flex items-center gap-1.5">
              <i className="ri-download-2-line text-xs" />{$ui("Download Template")}</button>
          </div>

          {!file && (
            <div
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files?.[0]) processFile(e.dataTransfer.files[0]); }}
              onClick={() => fileRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all flex flex-col items-center gap-2 ${drag ? "border-[#0088cc] bg-blue-50/50" : "border-input hover:border-[#0088cc]"}`}
            >
              <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={(e) => e.target.files?.[0] && processFile(e.target.files[0])} className="hidden" />
              <i className="ri-upload-cloud-2-line text-3xl text-[#0088cc]" />
              <p className="font-semibold text-foreground">{$ui("Click to browse or drag and drop spreadsheet (.xlsx, .csv)")}</p>
            </div>
          )}

          {parsing && <div className="py-6 text-center text-muted-foreground"><i className="ri-loader-4-line animate-spin text-lg" />{" "}{$ui("Scanning file...")}</div>}

          {file && !parsing && (
            <div className="space-y-2">
              <div className="flex items-center justify-between pb-1 border-b border-border">
                <span className="font-bold text-foreground truncate">{file.name} ({$ui((file.size / 1024).toFixed(1))}{" "}{$ui("KB)")}</span>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded font-semibold">{validCount}{" "}{$ui("Valid")}</span>
                  <button type="button" onClick={() => { setFile(null); setRows([]); }} className="text-muted-foreground hover:text-foreground underline cursor-pointer">{$ui("Change")}</button>
                </div>
              </div>
              <div className="border border-border rounded-xl overflow-hidden max-h-52 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted text-foreground font-semibold sticky top-0">
                    <tr>
                      <th className="py-2 px-3 w-10">#</th>
                      <th className="py-2 px-3">{$ui("Position Name")}</th>
                      <th className="py-2 px-3">{$ui("Status")}</th>
                      <th className="py-2 px-3">{$ui("Validation")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((r) => (
                      <tr key={r.rowNumber} className={r.isValid ? "hover:bg-accent" : "bg-rose-50/50 text-rose-900"}>
                        <td className="py-1.5 px-3 text-muted-foreground">{r.rowNumber}</td>
                        <td className="py-1.5 px-3 font-medium">{r.name || $ui("Missing")}</td>
                        <td className="py-1.5 px-3"><span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-muted uppercase">{r.status}</span></td>
                        <td className="py-1.5 px-3 font-medium">{r.isValid ? <span className="text-emerald-600 inline-flex items-center gap-1"><CheckIcon className="size-4 shrink-0" aria-hidden="true" />{$ui("Valid")}</span> : <span className="text-rose-600 inline-flex items-center gap-1"><XMarkIcon className="size-4 shrink-0" aria-hidden="true" />{r.error}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-border flex items-center justify-between shrink-0 bg-muted">
          <button type="button" onClick={onClose} className="px-4 py-2 bg-white text-foreground font-semibold rounded-lg border border-input hover:bg-accent cursor-pointer">{$ui("Cancel")}</button>
          <button type="button" onClick={handleCommit} disabled={!validCount || importing} className="px-5 py-2 bg-[#0088cc] hover:bg-[#0077b3] disabled:opacity-40 text-white font-semibold rounded-lg shadow-sm cursor-pointer">
            {importing ? $ui("Importing...") : $ui("Import {{value0}}", { value0: (validCount > 0 ? `${validCount} Position${validCount > 1 ? "s" : ""}` : "") })}
          </button>
        </div>
      </div>
    </div>
  );
});
