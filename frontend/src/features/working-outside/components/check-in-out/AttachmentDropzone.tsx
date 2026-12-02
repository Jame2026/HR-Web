import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useRef, useState } from "react";
import {
  ACCEPTED_FILE_ATTRIBUTE,
  validateAttachment,
} from "../../shared/checkInFlow";

interface AttachmentDropzoneProps {
  file: File | null;
  onSelect: (file: File | null) => void;
  onReject: (message: string) => void;
  disabled?: boolean;
}

export function AttachmentDropzone({ file, onSelect, onReject, disabled = false }: AttachmentDropzoneProps) {
  const $ui = useAppUiText();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const accept = (candidate: File | undefined) => {
    if (!candidate) return;
    const error = validateAttachment(candidate);
    if (error) {
      onReject(error);
      return;
    }
    onSelect(candidate);
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-foreground">
        {$ui("Supporting Attachment")} <span className="text-red-500">*</span>
      </label>

      {file ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-white p-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <i className="ri-file-paper-2-line text-base" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">{file.name}</p>
              <p className="text-[11px] text-muted-foreground">{Math.max(1, Math.round(file.size / 1024))} KB</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
            disabled={disabled}
            className="shrink-0 cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:text-rose-600 disabled:opacity-50"
            aria-label={$ui("Remove attachment")}
            title={$ui("Remove attachment")}
          >
            <i className="ri-delete-bin-line text-sm" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            accept(event.dataTransfer.files?.[0]);
          }}
          className={`flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/40"
          }`}
        >
          <i className="ri-upload-cloud-2-line text-2xl text-primary" />
          <span className="text-xs font-semibold text-primary">{$ui("Click to upload or drag and drop")}</span>
          <span className="text-[11px] text-muted-foreground">{$ui("PDF, DOCX, XLSX, PNG, JPG - Max 10MB")}</span>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept={ACCEPTED_FILE_ATTRIBUTE}
        onChange={(event) => accept(event.target.files?.[0])}
      />
    </div>
  );
}
