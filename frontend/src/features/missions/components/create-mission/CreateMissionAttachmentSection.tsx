import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { FieldRow, SECTION_CARD, SECTION_TITLE } from "./createFormStyles";

interface CreateMissionAttachmentSectionProps {
  required?: boolean;
  attachmentFile: File | null;
  setAttachmentFile: (f: File | null) => void;
  isDragOver: boolean;
  setIsDragOver: (over: boolean) => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
}

export const CreateMissionAttachmentSection: React.FC<CreateMissionAttachmentSectionProps> = ({
  required = false,
  attachmentFile,
  setAttachmentFile,
  isDragOver,
  setIsDragOver,
  fileInputRef,
}) => {
  const $ui = useAppUiText();
  return (
    <div className={SECTION_CARD}>
      <h2 className={`${SECTION_TITLE} mb-5`}>{$ui("ATTACHMENT INFO")}{required && <span className="text-rose-500 ml-1">*</span>}
      </h2>

      <FieldRow label={$ui("Attachment")} required={required}>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                setAttachmentFile(e.target.files[0]);
              }
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                setAttachmentFile(e.dataTransfer.files[0]);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border border-dashed rounded-[6px] p-4 text-center cursor-pointer transition-colors ${
              isDragOver
                ? "border-sky-500 bg-sky-50/50 dark:bg-sky-950/20"
                : "border-slate-300 dark:border-border hover:border-sky-500 dark:hover:border-sky-400 bg-slate-50 dark:bg-muted/40"
            }`}
          >
            {attachmentFile ? (
              <div className="flex items-center justify-center gap-2 text-sm text-foreground">
                <div className="flex min-w-0 items-center gap-2">
                  <i className="ri-file-text-line text-base text-sky-600" />
                  <span className="font-medium text-foreground truncate max-w-xs">
                    {attachmentFile.name}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    ({$ui(Math.round(attachmentFile.size / 1024))}{$ui("KB)")}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAttachmentFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="p-1 text-muted-foreground hover:text-rose-500 cursor-pointer"
                  title={$ui("Remove file")}
                >
                  <i className="ri-close-line text-base" />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground select-none">
                <i className="ri-upload-cloud-2-line text-base text-muted-foreground" />
                <span>{$ui("Drop file here or")}</span>
                <span className="text-sky-600 dark:text-sky-400 hover:underline font-medium">{$ui("Browse")}</span>
              </div>
            )}
          </div>
        </div>
      </FieldRow>
    </div>
  );
};

