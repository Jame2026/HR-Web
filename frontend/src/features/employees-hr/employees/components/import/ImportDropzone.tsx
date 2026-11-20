import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useRef, useState } from "react";

interface ImportDropzoneProps {
  file: File | null;
  onFileSelected: (file: File) => void;
  accept?: string;
  supportText?: string;
}

export const ImportDropzone = memo(function ImportDropzone({
  file,
  onFileSelected,
  accept = ".xlsx,.csv",
  supportText,
}: ImportDropzoneProps) {
  const $ui = useAppUiText();
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) onFileSelected(dropped);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      onClick={() => fileInputRef.current?.click()}
      className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-all ${
        isDragging
          ? "border-primary bg-muted"
          : file
          ? "border-emerald-400 bg-emerald-50/20 dark:bg-emerald-950/20"
          : "border-input hover:border-slate-400 bg-muted"
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFileSelected(f);
        }}
        className="hidden"
      />
      <div className="w-10 h-10 rounded-full bg-white shadow-xs border border-border flex items-center justify-center mx-auto mb-2.5 text-xl text-primary dark:text-[#7ba3d4]">
        <i className={file ? "ri-file-excel-line text-emerald-600" : "ri-upload-cloud-line"} />
      </div>
      {file ? (
        <div>
          <p className="text-xs font-semibold text-foreground">{file.name}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {$ui((file.size / 1024).toFixed(1))}{$ui("KB &bull; Click to choose another file")}</p>
        </div>
      ) : (
        <div>
          <p className="text-xs font-medium text-foreground">{$ui("Drop your Excel or CSV file here, or")}<span className="text-primary dark:text-[#7ba3d4] underline">{$ui("Browse")}</span>
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{supportText ?? $ui("Supports .xlsx and .csv, including full employee exports")}</p>
        </div>
      )}
    </div>
  );
});
