import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useRef, useState } from "react";

interface CellLeaveAttachmentProps {
  attachmentFile: File | null;
  setAttachmentFile: (f: File | null) => void;
}

export const CellLeaveAttachment = memo(function CellLeaveAttachment({
  attachmentFile,
  setAttachmentFile,
}: CellLeaveAttachmentProps) {
  const $ui = useAppUiText();
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-4 pt-4 border-t border-border">
      <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("ATTACHMENT INFO")}</h3>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
        <label className="sm:col-span-3 text-right font-medium text-foreground pt-2">{$ui("Attachment")}</label>
        <div className="sm:col-span-9">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setAttachmentFile(f);
            }}
          />
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) setAttachmentFile(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`w-full border border-dashed rounded-md py-5 px-4 text-center cursor-pointer transition-colors ${
              isDragOver
                ? "border-[#0284c7] bg-sky-50 dark:bg-sky-950/40"
                : "border-input bg-white hover:border-gray-400"
            }`}
          >
            <div className="flex items-center justify-center gap-1.5 text-xs text-foreground">
              <i className="ri-upload-cloud-2-line text-base text-muted-foreground" />
              {attachmentFile ? (
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#0284c7] truncate max-w-xs">{attachmentFile.name}</span>
                  <span className="text-[10px] text-muted-foreground">({$ui((attachmentFile.size / 1024).toFixed(1))}{" "}{$ui("KB)")}</span>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setAttachmentFile(null); }}
                    className="p-1 text-muted-foreground hover:text-rose-500 transition-colors"
                    title={$ui("Remove file")}
                  >
                    <i className="ri-close-line text-sm" />
                  </button>
                </div>
              ) : (
                <>
                  <span>{$ui("Drop file here or")}</span>
                  <span className="text-[#0284c7] font-semibold hover:underline">{$ui("Browse")}</span>
                </>
              )}
            </div>
            <div className="mt-1 flex items-center justify-center gap-1 text-[10px] text-muted-foreground font-medium">
              <i className="ri-amazon-line text-[11px] text-[#FF9900]" />
              <span>{$ui("Attachments stored securely on AWS S3")}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
