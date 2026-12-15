import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useRef, useState } from "react";
import type { ExitFormState } from "../../types";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

interface ExitAttachmentSectionProps {
  form: ExitFormState;
  onChange: (field: keyof ExitFormState, value: any) => void;
  onUploadDocument: (file: File, employeeId?: string | null) => Promise<{ url: string; name: string } | null>;
}

export const ExitAttachmentSection = memo(function ExitAttachmentSection({
  form,
  onChange,
  onUploadDocument,
}: ExitAttachmentSectionProps) {
  const $ui = useAppUiText();
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setUploading(true);
    const result = await onUploadDocument(file, form.employee_id || null);
    if (result) {
      onChange("document_url", result.url);
      onChange("document_name", result.name);
    }
    setUploading(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
      <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("ATTACHMENT INFO")}</h3>

      <FieldRow label={$ui("Attachment")}>
        <div>
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
              e.target.value = "";
            }}
          />

          {form.document_url ? (
            <div className="flex items-center justify-between p-3 rounded-[6px] border border-slate-200 dark:border-border bg-muted">
              <div className="flex items-center gap-2.5 min-w-0">
                <i className="ri-file-text-line text-[#0284c7] text-lg flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {form.document_name || $ui("Attachment")}
                  </p>
                  <a
                    href={form.document_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-[#0284c7] hover:underline"
                  >{$ui("View file")}</a>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onChange("document_url", "");
                  onChange("document_name", "");
                }}
                className="text-muted-foreground hover:text-rose-500 cursor-pointer p-1 text-sm"
              >
                <i className="ri-close-line" />
              </button>
            </div>
          ) : (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className="border border-dashed border-slate-300 dark:border-border rounded-[6px] p-4 text-center cursor-pointer hover:border-sky-500 dark:hover:border-sky-400 bg-slate-50 dark:bg-muted/40 transition-colors group"
            >
              {uploading ? (
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <div className="w-4 h-4 border-2 border-[#0284c7] border-t-transparent rounded-full animate-spin" />
                  <span>{$ui("Uploading attachment to AWS S3…")}</span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <i className="ri-upload-cloud-2-line text-base text-muted-foreground" />
                  <span>{$ui("Drop file here or")}</span>
                  <span className="text-[#0284c7] hover:underline font-medium">{$ui("Browse")}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </FieldRow>
    </div>
  );
});
