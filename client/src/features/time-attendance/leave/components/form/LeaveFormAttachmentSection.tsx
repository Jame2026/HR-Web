import React from "react";
import type { LeaveFormData } from "../../types";
import { AttachmentFileList } from "./AttachmentFileList";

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
  const attachedFiles: File[] =
    formData.attachment_files && formData.attachment_files.length > 0
      ? formData.attachment_files
      : formData.attachment_file
      ? [formData.attachment_file]
      : [];

  const hasLegacyUrl = Boolean(formData.attachment_url);
  const totalCount = attachedFiles.length + (hasLegacyUrl ? 1 : 0);

  return (
    <div className="space-y-4 w-full my-4">
      {/* ATTACHMENT INFO Blue Header */}
      <div>
        <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
          ATTACHMENT INFO
        </h3>
      </div>

      {/* Row: Attachment Label Left, Dropzone Right */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-6">
        <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0 sm:pt-2">
          Attachment
        </label>

        <div className="w-full flex-1">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleFileChange}
            accept="image/*,.pdf,.doc,.docx"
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
                className={`border border-dashed rounded py-2 px-3 text-center cursor-pointer transition-all flex items-center justify-center gap-2 ${
                  isDragOver
                    ? "border-[#0284c7] bg-blue-50/50 dark:bg-blue-950/30"
                    : "border-slate-300 dark:border-slate-700 hover:border-[#0284c7] bg-white/70 dark:bg-slate-900/70"
                }`}
              >
                <i className="ri-upload-cloud-line text-sm text-[#0284c7]" />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Add more files (drop or browse)
                </span>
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
              className={`border border-dashed rounded py-3 px-4 text-center cursor-pointer transition-all flex items-center justify-center gap-2 ${
                isDragOver
                  ? "border-[#0284c7] bg-blue-50/50 dark:bg-blue-950/30"
                  : activeTypeCfg?.requiresUpload
                  ? "border-rose-300 dark:border-rose-800 bg-rose-50/20"
                  : "border-slate-300 dark:border-slate-700 hover:border-[#0284c7] bg-white dark:bg-slate-900"
              }`}
            >
              <i className="ri-upload-cloud-line text-slate-500 dark:text-slate-400 text-base" />
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Drop file here or <span className="text-[#0284c7] font-semibold hover:underline">Browse</span>
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
