import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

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
    <div className={required ? "space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs" : "space-y-4 pt-6 border-t border-border"}>
      <h2 className={required ? "mb-5 text-sm font-bold uppercase tracking-wider text-[#0284c7]" : "text-xs font-bold text-[#0284c7] uppercase tracking-wider"}>{$ui("ATTACHMENT INFO")}{required && <span className="text-rose-500">*</span>}
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
        <label className="sm:col-span-2 sm:text-right font-medium text-foreground text-xs pt-2">{$ui("Attachment")}{required && <span className="text-rose-500">*</span>}
        </label>

        <div className="sm:col-span-10">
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
            className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
              isDragOver
                ? "border-sky-500 bg-sky-50/50 dark:bg-sky-950/20"
                : "border-input hover:border-slate-400 bg-muted"
            }`}
          >
            {attachmentFile ? (
              <div className="flex items-center justify-between p-2 bg-white rounded border border-border max-w-md mx-auto text-xs">
                <div className="flex items-center gap-2 truncate">
                  <i className="ri-file-text-line text-lg text-sky-600" />
                  <span className="font-medium text-foreground truncate">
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
              <div className="space-y-1 select-none">
                <i className="ri-upload-cloud-2-line text-3xl text-muted-foreground" />
                <div className="text-xs text-foreground">
                  <span className="font-semibold text-[#0284c7]">{$ui("Click to upload")}</span>{$ui("or drag and drop")}</div>
                <p className="text-[11px] text-muted-foreground">{$ui("PDF, DOCX, XLSX, PNG, JPG (max. 10MB)")}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

