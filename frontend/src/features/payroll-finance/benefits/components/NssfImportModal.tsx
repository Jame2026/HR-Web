import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useCallback } from "react";
import type { NssfEmployee } from "../types";
import { NssfImportDropZone } from "./NssfImportDropZone";
import { NssfImportPreviewTable } from "./NssfImportPreviewTable";
import { parseNssfFile, downloadNssfTemplate, type ImportRow } from "./nssfImportParser";

interface NssfImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (rows: Partial<NssfEmployee>[]) => Promise<void>;
  saving: boolean;
}

export function NssfImportModal({ isOpen, onClose, onImport, saving }: NssfImportModalProps) {
  const $ui = useAppUiText();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);

  const handleFileSelect = useCallback(async (f: File | null) => {
    setFile(f);
    setParseError(null);
    setPreview([]);

    if (!f) return;

    const result = await parseNssfFile(f);
    if (result.error) {
      setParseError(result.error);
    } else if (result.rows) {
      setPreview(result.rows);
    }
  }, []);

  const handleSubmit = async () => {
    if (preview.length === 0) return;
    await onImport(preview);
    setFile(null);
    setPreview([]);
    onClose();
  };

  const handleDownloadTemplate = () => {
    downloadNssfTemplate();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <i className="ri-upload-cloud-2-line text-primary text-lg" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">{$ui("Import NSSF Data")}</h2>
              <p className="text-xs text-muted-foreground">{$ui("Upload Excel or CSV file to update employee NSSF records")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-accent rounded-lg transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-muted-foreground text-lg" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-6 space-y-4">
          <NssfImportDropZone
            file={file}
            onFileSelect={handleFileSelect}
            onDownloadTemplate={handleDownloadTemplate}
          />

          {/* Error */}
          {parseError && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3">
              <i className="ri-error-warning-line text-red-500 mt-0.5" />
              <p className="text-xs text-red-700">{parseError}</p>
            </div>
          )}

          <NssfImportPreviewTable preview={preview} />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-border bg-muted">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-foreground border border-border rounded-xl hover:bg-accent transition-colors cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={preview.length === 0 || saving}
            className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-primary-foreground bg-primary rounded-xl hover:bg-[#1e3167] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />{$ui("Importing...")}</>
            ) : (
              <>
                <i className="ri-check-line" />{$ui("Import")}{preview.length > 0 ? $ui("{{value0}} Records", { value0: (preview.length) }) : ""}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
