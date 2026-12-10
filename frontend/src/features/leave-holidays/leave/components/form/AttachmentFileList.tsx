import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface AttachmentFileListProps {
  attachedFiles: File[];
  hasLegacyUrl: boolean;
  legacyUrl?: string;
  hasSingleFile: boolean;
  onRemove: (index?: number) => void;
}

function getFileIcon(name: string) {
  const ext = name.split(".").pop()?.toLowerCase();
  if (["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(ext || "")) {
    return {
      icon: "ri-image-line",
      color: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-100 dark:border-emerald-900/50",
    };
  }
  if (ext === "pdf") {
    return {
      icon: "ri-file-pdf-2-line",
      color: "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 border-rose-100 dark:border-rose-900/50",
    };
  }
  if (["doc", "docx"].includes(ext || "")) {
    return {
      icon: "ri-file-word-line",
      color: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 border-blue-100 dark:border-blue-900/50",
    };
  }
  return {
    icon: "ri-file-text-line",
    color: "text-primary dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border-blue-100 dark:border-blue-900/50",
  };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AttachmentFileList({
  attachedFiles,
  hasLegacyUrl,
  legacyUrl,
  hasSingleFile,
  onRemove,
}: AttachmentFileListProps) {
  const $ui = useAppUiText();
  const viewLegacy = () => {
    if (legacyUrl) window.open(legacyUrl, "_blank", "noopener,noreferrer");
  };
  return (
    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
      {attachedFiles.map((file, idx) => {
        const meta = getFileIcon(file.name);
        const viewFile = () => {
          const url = URL.createObjectURL(file);
          window.open(url, "_blank", "noopener,noreferrer");
          window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        };
        return (
          <div
            key={`${file.name}-${file.size}-${idx}`}
            className="p-2 sm:p-2.5 bg-muted border border-border rounded flex items-center justify-between gap-2 shadow-2xs transition-all hover:border-input dark:hover:border-slate-600"
          >
            <button
              type="button"
              onClick={viewFile}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
              title={$ui("View")}
            >
              <div
                className={`w-7 h-7 rounded flex items-center justify-center text-xs shrink-0 border ${meta.color}`}
              >
                <i className={meta.icon} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate hover:text-[#0284c7]">
                  {file.name}
                </p>
                <p className="text-[9px] text-muted-foreground">
                  {formatFileSize(file.size)}
                </p>
              </div>
            </button>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={viewFile}
                className="p-1 sm:px-2 sm:py-0.5 text-[10.5px] font-bold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded transition-colors cursor-pointer border border-transparent hover:border-sky-200"
                title={$ui("View")}
              >
                <i className="ri-external-link-line sm:mr-1" />
                <span className="hidden sm:inline">{$ui("View")}</span>
              </button>
              <button
                type="button"
                onClick={() => onRemove(idx)}
                className="p-1 sm:px-2 sm:py-0.5 text-[10.5px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors cursor-pointer shrink-0 border border-transparent hover:border-rose-200"
                title={$ui("Remove file")}
              >
                <i className="ri-close-line sm:hidden" />
                <i className="ri-delete-bin-line hidden sm:inline sm:mr-1" />
                <span className="hidden sm:inline">{$ui("Remove")}</span>
              </button>
            </div>
          </div>
        );
      })}

      {hasLegacyUrl && !hasSingleFile && (
        <div className="p-2 sm:p-2.5 bg-muted border border-border rounded flex items-center justify-between gap-2 shadow-2xs">
          <button
            type="button"
            onClick={viewLegacy}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
            title={$ui("View")}
          >
            <div className="w-7 h-7 rounded bg-blue-50 dark:bg-blue-950/60 text-[#0284c7] flex items-center justify-center text-xs shrink-0 border border-blue-100">
              <i className="ri-attachment-line" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-foreground truncate hover:text-[#0284c7]">
                {legacyUrl?.split("/").pop() || $ui("Pre-attached Document")}
              </p>
              <p className="text-[9px] text-emerald-600 font-semibold">{$ui("Already attached")}</p>
            </div>
          </button>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={viewLegacy}
              className="p-1 sm:px-2 sm:py-0.5 text-[10.5px] font-bold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded transition-colors cursor-pointer border border-transparent hover:border-sky-200"
              title={$ui("View")}
            >
              <i className="ri-external-link-line sm:mr-1" />
              <span className="hidden sm:inline">{$ui("View")}</span>
            </button>
            <button
              type="button"
              onClick={() => onRemove()}
              className="px-2 py-0.5 text-[10.5px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 rounded transition-colors cursor-pointer shrink-0"
            >
              <i className="ri-close-line sm:hidden" />
              <i className="ri-delete-bin-line hidden sm:inline mr-1" />
              <span className="hidden sm:inline">{$ui("Remove")}</span></button>
          </div>
        </div>
      )}
    </div>
  );
}