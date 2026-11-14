import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useRef } from "react";
import { EXPECTED_HEADERS } from "./nssfImportParser";

interface NssfImportDropZoneProps {
  file: File | null;
  onFileSelect: (f: File | null) => void;
  onDownloadTemplate: () => void;
}

export function NssfImportDropZone({
  file,
  onFileSelect,
  onDownloadTemplate,
}: NssfImportDropZoneProps) {
  const $ui = useAppUiText();
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) onFileSelect(f);
  };

  return (
    <>
      {/* Template Download */}
      <div className="flex items-center justify-between bg-blue-50 border border-blue-100 rounded-xl p-3">
        <div className="flex items-center gap-2.5">
          <i className="ri-file-excel-2-line text-green-600 text-lg" />
          <div>
            <p className="text-xs font-semibold text-foreground">{$ui("Download Import Template")}</p>
            <p className="text-[11px] text-muted-foreground">{$ui("Use this template to format your data correctly")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDownloadTemplate}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-border text-xs font-semibold text-foreground rounded-lg hover:bg-accent transition-colors cursor-pointer shadow-xs"
        >
          <i className="ri-download-line" />{$ui("Template")}</button>
      </div>

      {/* Required Columns */}
      <div className="bg-muted rounded-xl border border-border p-3">
        <p className="text-[11px] font-bold text-foreground mb-2 uppercase tracking-wide">{$ui("Required Columns")}</p>
        <div className="flex flex-wrap gap-1.5">
          {EXPECTED_HEADERS.map((h) => (
            <span key={h} className="text-[11px] bg-white border border-border text-foreground px-2 py-0.5 rounded-md font-medium">
              {h}
            </span>
          ))}
        </div>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
          dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-accent"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="hidden"
          onChange={(e) => onFileSelect(e.target.files?.[0] ?? null)}
        />
        <div className="flex flex-col items-center gap-2">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${dragOver ? "bg-primary/10" : "bg-muted"}`}>
            <i className={`ri-cloud-upload-line text-2xl ${dragOver ? "text-primary" : "text-muted-foreground"}`} />
          </div>
          {file ? (
            <div>
              <p className="text-sm font-semibold text-foreground">{file.name}</p>
              <p className="text-xs text-muted-foreground">{$ui((file.size / 1024).toFixed(1))}{" "}{$ui("KB")}</p>
            </div>
          ) : (
            <div>
              <p className="text-sm font-semibold text-foreground">{$ui("Drop file here or click to browse")}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{$ui("Supports .csv, .xlsx, .xls")}</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
