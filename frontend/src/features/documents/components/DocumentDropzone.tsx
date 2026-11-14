import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo } from "react";
import { MAX_FILE_SIZE_MB, MAX_FILE_SIZE_BYTES } from "../constants";
import { toast } from "@/components/Toast";

interface DocumentDropzoneProps {
  fileUpload: File | null;
  setFileUpload: (file: File | null) => void;
  fileLink: string;
  setFileLink: (link: string) => void;
  dragOver: boolean;
  setDragOver: (drag: boolean) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

export const DocumentDropzone = memo(function DocumentDropzone({
  fileUpload,
  setFileUpload,
  fileLink,
  setFileLink,
  dragOver,
  setDragOver,
  fileInputRef,
}: DocumentDropzoneProps) {
  const $ui = useAppUiText();
  return (
    <div>
      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Attach File or Resource")}</label>
      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(true);
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) {
            if (dropped.size > MAX_FILE_SIZE_BYTES) {
              toast(appUiText("File Too Large"), appUiText("Maximum file size is {{value0}} MB.", { value0: (MAX_FILE_SIZE_MB) }), "error");
              return;
            }
            setFileUpload(dropped);
          }
        }}
        className={`w-full border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-colors ${
          dragOver
            ? "border-primary bg-primary/10"
            : "border-border hover:border-primary/40 hover:bg-accent"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.xlsx,.pptx,.jpg,.png"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && file.size > MAX_FILE_SIZE_BYTES) {
              toast(appUiText("File Too Large"), appUiText("Maximum file size is {{value0}} MB.", { value0: (MAX_FILE_SIZE_MB) }), "error");
              e.target.value = "";
              return;
            }
            setFileUpload(file || null);
          }}
        />

        {fileUpload ? (
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-primary">
            <i className="ri-file-text-line text-lg" />
            <span className="truncate max-w-[200px]">{fileUpload.name}</span>
            <span className="text-[10px] text-muted-foreground">
              ({$ui((fileUpload.size / (1024 * 1024)).toFixed(2))}{$ui("MB)")}</span>
          </div>
        ) : (
          <div className="space-y-1">
            <i className="ri-upload-cloud-line text-2xl text-muted-foreground" />
            <p className="text-xs font-bold text-foreground">{$ui("Click to upload or drag & drop")}</p>
            <p className="text-[10px] text-muted-foreground">{$ui("PDF, DOCX, XLSX, PNG up to")}{" "}{MAX_FILE_SIZE_MB}{$ui("MB")}</p>
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center gap-2">
        <span className="text-[10px] font-bold text-muted-foreground uppercase">{$ui("Or Link:")}</span>
        <input
          type="url"
          value={fileLink}
          onChange={(e) => setFileLink(e.target.value)}
          placeholder={$ui("https://drive.google.com/... or public URL")}
          className="flex-1 px-3 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary"
        />
      </div>
    </div>
  );
});
