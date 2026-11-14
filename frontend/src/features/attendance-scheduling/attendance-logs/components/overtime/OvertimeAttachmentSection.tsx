import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useId, useRef } from "react";

interface OvertimeAttachmentSectionProps {
  attachmentFile: File | null;
  setAttachmentFile: (file: File | null) => void;
}

export const OvertimeAttachmentSection = memo(function OvertimeAttachmentSection({
  attachmentFile,
  setAttachmentFile,
}: OvertimeAttachmentSectionProps) {
  const $ui = useAppUiText();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputId = useId();

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files?.[0]) {
      setAttachmentFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-border shadow-2xs space-y-4">
      <div className="flex items-center gap-2 pb-2.5 border-b border-border">
        <span className="w-6 h-6 rounded-lg bg-primary/10 text-primary dark:text-sky-400 flex items-center justify-center text-xs">
          <i className="ri-attachment-line font-bold" />
        </span>
        <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">{$ui("Attachment (Optional)")}</h3>
      </div>

      <div>
        <label htmlFor={fileInputId} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Upload Supporting Document or Signed Approval")}</label>

        <input
          id={fileInputId}
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.[0]) {
              setAttachmentFile(e.target.files[0]);
            }
          }}
        />

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="w-full border-2 border-dashed border-border hover:border-primary dark:hover:border-sky-500 rounded-2xl p-5 text-center cursor-pointer transition-all bg-muted hover:bg-white dark:hover:bg-slate-800 group"
        >
          {attachmentFile ? (
            <div className="flex items-center justify-between gap-3 text-left">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0">
                  <i className="ri-file-text-line text-base" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">{attachmentFile.name}</p>
                  <p className="text-[10px] text-muted-foreground">{$ui((attachmentFile.size / 1024).toFixed(1))}{" "}{$ui("KB")}</p>
                </div>
              </div>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="text-xs text-primary dark:text-sky-400 underline cursor-pointer">{$ui("Change")}</button>
              <button
                type="button"
                onClick={() => {
                  setAttachmentFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                aria-label={$ui("Remove attachment")}
                className="text-muted-foreground hover:text-rose-500 p-1 cursor-pointer"
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary dark:text-sky-400 flex items-center justify-center mx-auto text-lg mb-1 group-hover:scale-110 transition-transform">
                <i className="ri-upload-cloud-2-line" />
              </div>
              <p className="text-xs font-bold text-foreground">
                <button type="button" onClick={() => fileInputRef.current?.click()} className="underline cursor-pointer">{$ui("Click to upload")}</button>{" "}
                <span className="font-normal text-muted-foreground">{$ui("or drag & drop")}</span>
              </p>
              <p className="text-[10px] text-muted-foreground">{$ui("PDF, PNG, JPG up to 10MB")}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
