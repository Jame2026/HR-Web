import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo, useEffect, useRef, useState } from "react";
import type { NewRecord } from "../types";
import { WarningFileViewerModal } from "./WarningFileViewerModal";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

interface WarningAttachmentFieldProps {
  newRecord: NewRecord;
  handleFieldChange: (field: keyof NewRecord, value: any) => void;
}

export const WarningAttachmentField = memo(function WarningAttachmentField({
  newRecord,
  handleFieldChange,
}: Readonly<WarningAttachmentFieldProps>) {
  const $ui = useAppUiText();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [previewState, setPreviewState] = useState<{ url: string; name: string } | null>(null);
  const [fileObjectUrl, setFileObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    setPreviewState(null);
    if (!newRecord.document_file) {
      setFileObjectUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(newRecord.document_file);
    setFileObjectUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [newRecord.document_file, newRecord.document_url]);

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      handleFieldChange("document_file", droppedFile);
    }
  };

  return (
    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
      <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("ATTACHMENT INFO")}</h3>

      <FieldRow label="Attachment">
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          onChange={(e) => {
            const selectedFile = e.target.files?.[0];
            if (selectedFile) {
              handleFieldChange("document_file", selectedFile);
            }
          }}
        />
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleFileDrop}
          className={`border border-dashed rounded-[6px] p-4 text-center text-sm transition-colors flex flex-wrap items-center justify-center gap-2 ${
            dragOver
              ? "border-sky-500 bg-sky-50/50 dark:bg-sky-950/30"
              : "border-slate-300 dark:border-border hover:border-sky-500 dark:hover:border-sky-400 bg-slate-50 dark:bg-muted/40"
          }`}
        >
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 cursor-pointer text-sm text-muted-foreground"
          >
            <i className="ri-upload-cloud-2-line text-base text-muted-foreground" />
            <span>{$ui("Drop file here or")}</span>
            <span className="text-sky-600 dark:text-sky-400 font-medium hover:underline">{$ui("Browse")}</span>
          </button>
          {newRecord.document_file && (
            <span className="ml-2 font-medium text-foreground flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (fileObjectUrl && newRecord.document_file) {
                    setPreviewState({ url: fileObjectUrl, name: newRecord.document_file.name });
                  }
                }}
                className="text-foreground hover:text-sky-600 underline cursor-pointer"
                title={$ui("Click to view file")}
              >
                ({newRecord.document_file.name})
              </button>
              <button
                type="button"
                onClick={() => {
                  handleFieldChange("document_file", undefined);
                }}
                className="text-rose-500 hover:text-rose-700 ml-0.5 cursor-pointer"
                title={$ui("Remove file")}
              >
                <i className="ri-close-line" />
              </button>
            </span>
          )}
          {!newRecord.document_file && newRecord.document_url && (
            <span className="ml-2 font-medium text-foreground flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setPreviewState({ url: newRecord.document_url!, name: newRecord.document_name || "Attachment" });
                }}
                className="text-foreground hover:text-sky-600 underline cursor-pointer"
                title={$ui("Click to view file")}
              >
                ({newRecord.document_name || $ui("Attached File")})
              </button>
            </span>
          )}
        </div>
      </FieldRow>

      <WarningFileViewerModal
        url={previewState?.url ?? null}
        fileName={previewState?.name ?? null}
        onClose={() => setPreviewState(null)}
      />
    </div>
  );
});
