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

/**
 * Compact single-row uploader used by the check-in sheet. The whole row is the
 * picker; once a file is chosen it turns into a file summary with a remove
 * button, so the review step stays short on phones.
 */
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
      <div
        className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 transition-colors ${
          file
            ? "border-solid border-emerald-400 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/20"
            : dragging
              ? "border-2 border-dashed border-primary bg-primary/5"
              : "border-2 border-dashed border-primary/30 bg-muted/30"
        }`}
      >
        <span
          aria-hidden="true"
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${
            file ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" : "bg-primary/10 text-primary"
          }`}
        >
          <i className={`${file ? "ri-file-paper-2-line" : "ri-upload-2-line"} text-lg`} />
        </span>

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
          className="min-w-0 flex-1 cursor-pointer text-left disabled:cursor-not-allowed disabled:opacity-50"
          aria-label={`${file ? $ui("Replace attachment") : $ui("Attach file")}, ${$ui("Required")}`}
          aria-required="true"
        >
          <span className="block truncate text-sm font-medium text-foreground">
            {file ? file.name : $ui("Attach file")}
            <span className="ml-1 align-top text-rose-500" aria-hidden="true">*</span>
          </span>
          <span className="block text-xs text-muted-foreground">
            {file
              ? `${(file.size / 1024 / 1024).toFixed(2)} MB`
              : $ui("PDF, DOCX, XLSX, PNG, JPG · 10MB")}
          </span>
        </button>

        {file && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onSelect(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="shrink-0 cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:text-rose-600 disabled:opacity-50"
            aria-label={$ui("Remove attachment")}
            title={$ui("Remove attachment")}
          >
            <i className="ri-close-line text-base" />
          </button>
        )}
      </div>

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
