import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo, useRef, useState } from "react";
import type { ComplaintFormState } from "../types";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { WarningFileViewerModal } from "@/features/employees-hr/warnings/components/WarningFileViewerModal";

interface ComplaintAttachmentSectionProps {
  form: ComplaintFormState;
  setForm: React.Dispatch<React.SetStateAction<ComplaintFormState>>;
  onUploadDocument: (file: File, employeeId?: string | null) => Promise<{ url: string; name: string } | null>;
}

export const ComplaintAttachmentSection = memo(function ComplaintAttachmentSection({
  form,
  setForm,
  onUploadDocument,
}: ComplaintAttachmentSectionProps) {
  const $ui = useAppUiText();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewState, setPreviewState] = useState<{ url: string; name: string } | null>(null);

  const handleProcessFile = async (file: File) => {
    setUploading(true);
    const res = await onUploadDocument(file, form.employee_id || undefined);
    if (res) {
      setForm((prev) => ({
        ...prev,
        attachment_url: res.url,
        attachment_name: res.name,
      }));
    }
    setUploading(false);
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleProcessFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
      <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("ATTACHMENT INFO")}</h3>

      <FieldRow label="Attachment">
        <div>
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept=".pdf,.doc,.docx,.xlsx,.xls,.png,.jpg,.jpeg"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleProcessFile(e.target.files[0]);
                e.target.value = "";
              }
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleFileDrop}
            onClick={() => !uploading && fileInputRef.current?.click()}
            className={`border border-dashed rounded-[6px] p-4 text-sm cursor-pointer transition-colors flex items-center justify-center gap-2 ${
              dragOver
                ? "border-sky-500 bg-sky-50/40 dark:bg-sky-950/20"
                : "border-slate-300 dark:border-border hover:border-sky-500 dark:hover:border-sky-400 bg-slate-50 dark:bg-muted/40"
            }`}
          >
            {uploading ? (
              <div className="flex items-center gap-2 text-muted-foreground font-medium">
                <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                <span>{$ui("Uploading to AWS S3...")}</span>
              </div>
            ) : (
              <>
                <i className="ri-upload-cloud-2-line text-base text-muted-foreground" />
                <span className="text-muted-foreground">{$ui("Drop file here or")}</span>
                <span className="text-sky-600 dark:text-sky-400 font-medium hover:underline">{$ui("Browse")}</span>

                {form.attachment_url && (
                  <span className="ml-2 font-medium text-foreground flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewState({
                          url: form.attachment_url,
                          name: form.attachment_name || "Attachment",
                        });
                      }}
                      className="text-sky-700 hover:underline max-w-[200px] truncate"
                      title={$ui("Click to view file")}
                    >
                      ({form.attachment_name || $ui("Attached File")})
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setForm((f) => ({
                          ...f,
                          attachment_url: "",
                          attachment_name: "",
                        }));
                      }}
                      className="text-rose-500 hover:text-rose-700 p-0.5"
                      title={$ui("Remove attachment")}
                    >
                      <i className="ri-close-line text-sm" />
                    </button>
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </FieldRow>

      {previewState && (
        <WarningFileViewerModal
          url={previewState.url}
          fileName={previewState.name}
          onClose={() => setPreviewState(null)}
        />
      )}
    </div>
  );
});
