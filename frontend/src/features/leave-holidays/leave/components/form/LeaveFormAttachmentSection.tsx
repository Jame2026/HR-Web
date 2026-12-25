import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { LeaveFormData } from "../../types";
import { AttachmentFileList } from "./AttachmentFileList";
import { LeaveFormSection } from "./LeaveFormSection";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

interface LeaveFormAttachmentSectionProps {
  formData: LeaveFormData;
  activeTypeCfg?: { code?: string; requiresUpload?: boolean };
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  isDragOver: boolean;
  setIsDragOver: React.Dispatch<React.SetStateAction<boolean>>;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleFileDrop: (e: React.DragEvent) => void;
  handleRemoveAttachment: (index?: number) => void;
}

export function LeaveFormAttachmentSection({
  formData,
  activeTypeCfg,
  fileInputRef,
  isDragOver,
  setIsDragOver,
  handleFileChange,
  handleFileDrop,
  handleRemoveAttachment,
}: LeaveFormAttachmentSectionProps) {
  const $ui = useAppUiText();
  const attachedFiles: File[] =
    formData.attachment_files && formData.attachment_files.length > 0
      ? formData.attachment_files
      : formData.attachment_file
      ? [formData.attachment_file]
      : [];

  const hasLegacyUrl = Boolean(formData.attachment_url);
  const totalCount = attachedFiles.length + (hasLegacyUrl ? 1 : 0);

  return (
    <LeaveFormSection title="ATTACHMENT INFO">
      <FieldRow label={$ui("Attachment")} required={activeTypeCfg?.requiresUpload} className="sm:items-start">
        <div className="w-full">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleFileChange}
            accept="image/*,.pdf"
          />

          {totalCount > 0 ? (
            <div className="space-y-2">
              <AttachmentFileList
                attachedFiles={attachedFiles}
                hasLegacyUrl={hasLegacyUrl}
                legacyUrl={formData.attachment_url}
                hasSingleFile={Boolean(formData.attachment_file)}
                onRemove={handleRemoveAttachment}
              />

              {/* Add more files drop zone / button */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleFileDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`leave-form-attachment-box flex cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-dashed border-slate-300 px-3 py-2 text-center transition-all dark:border-border ${
                  isDragOver
                    ? "border-[#0284c7] bg-blue-50/50 dark:bg-blue-950/30"
                    : "hover:border-[#0284c7] bg-slate-50 dark:bg-muted/40"
                }`}
              >
                <i className="ri-upload-cloud-line text-sm text-[#0284c7]" />
                <span className="text-xs font-semibold text-foreground md:hidden">{$ui("Tap to upload or take a photo")}</span>
                <span className="hidden text-xs font-semibold text-foreground md:inline">{$ui("Add more files (drop or browse)")}</span>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleFileDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`leave-form-attachment-box flex cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-dashed border-slate-300 px-4 py-3 text-center transition-all dark:border-border ${
                isDragOver
                  ? "border-[#0284c7] bg-blue-50/50 dark:bg-blue-950/30"
                  : activeTypeCfg?.requiresUpload
                  ? "border-rose-300 dark:border-rose-800 bg-rose-50/20"
                  : "hover:border-[#0284c7] bg-slate-50 dark:bg-muted/40"
              }`}
            >
              <i className="ri-upload-cloud-line text-muted-foreground text-base" />
              <span className="text-xs font-medium text-foreground md:hidden">
                {$ui("Tap to upload or take a photo")}
                <span className="block text-[10px] font-normal text-muted-foreground">{$ui("PDF, JPG or PNG · max 5 MB")}</span>
              </span>
              <span className="hidden text-xs font-medium text-foreground md:inline">{$ui("Drop file here or")}<span className="text-[#0284c7] font-semibold hover:underline">{$ui("Browse")}</span></span>
            </div>
          )}
        </div>
      </FieldRow>
    </LeaveFormSection>
  );
}
