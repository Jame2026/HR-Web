import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useRef, useState, useCallback } from "react";
import type { EmployeePayrollAttachment } from "../../../types";
import { uploadMultipleFilesToS3 } from "@/lib/s3-storage";
import { useEmployeeUploadOwner } from "../uploadOwnerContext";
import { toast } from "@/components/Toast";
import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";

interface CompAttachmentsSectionProps {
  attachments: EmployeePayrollAttachment[];
  onChange: (attachments: EmployeePayrollAttachment[]) => void;
}

export const CompAttachmentsSection = memo(function CompAttachmentsSection({
  attachments,
  onChange,
}: CompAttachmentsSectionProps) {
  const $ui = useAppUiText();
  const uploadOwner = useEmployeeUploadOwner();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || !fileList.length) return;
      const fileArray = Array.from(fileList);
      setUploading(true);
      try {
        const uploaded = await uploadMultipleFilesToS3(fileArray, { purpose: "employee-profile", ownerId: uploadOwner });
        const newItems: EmployeePayrollAttachment[] = uploaded.map((item) => ({
          name: item.name,
          url: item.url,
          size: item.size,
          type: item.type,
          uploaded_at: new Date().toISOString(),
        }));
        onChange([...attachments, ...newItems]);
        toast(appUiText("File Uploaded"), appUiText("Added {{value0}} attachment(s).", { value0: (fileArray.length) }), "success");
      } catch (err) {
        console.error("Payroll upload error:", err);
        toast(appUiText("Upload Failed"), err instanceof Error ? err.message : appUiText("Could not upload file"), "error");
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [attachments, onChange, uploadOwner]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleFiles(e.dataTransfer.files);
      }
    },
    [handleFiles]
  );

  const handleRemoveAttachment = (url: string) => {
    onChange(attachments.filter((a) => a.url !== url));
  };

  return (
    <div className="space-y-4 pt-4 border-t border-border">
      <h3 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("ATTACHMENT INFO")}</h3>

      <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] items-start gap-y-3 gap-x-6">
        <label className="text-xs font-semibold text-foreground sm:text-right pt-2.5">{$ui("Attachment")}</label>

        <div className="space-y-3 w-full">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            className={`border border-dashed rounded-md p-3.5 text-center transition-all bg-white ${
              isDragOver ? "border-primary bg-primary/5" : "border-input hover:border-slate-400"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
              onChange={(e) => handleFiles(e.target.files)}
            />

            <div className="flex items-center justify-center gap-1.5 text-xs text-foreground">
              <i className={uploading ? "ri-loader-4-line animate-spin text-primary" : "ri-upload-cloud-line text-muted-foreground text-base"} />
              <span>{$ui("Drop file here or")}</span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="font-medium text-primary hover:underline cursor-pointer ml-0.5"
              >{$ui("Browse")}</button>
            </div>
          </div>

          {attachments && attachments.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {attachments.map((att, idx) => (
                <AttachmentRow
                  key={att.url || idx}
                  name={att.name}
                  url={att.url}
                  size={att.size}
                  type={att.type}
                  onRemove={() => handleRemoveAttachment(att.url)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
