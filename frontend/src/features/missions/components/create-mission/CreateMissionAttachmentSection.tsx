import { useEffect, useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { FieldRow, SECTION_CARD, SECTION_TITLE } from "./createFormStyles";

const previewable = /^(application\/pdf|image\/(png|jpeg|gif|webp|avif)|text\/plain)$/;

function PendingFile({ file, remove }: { file: File; remove: () => void }) {
  const $ui = useUiText();
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const localUrl = URL.createObjectURL(file);
    setUrl(localUrl);
    return () => URL.revokeObjectURL(localUrl);
  }, [file]);
  const canPreview = previewable.test(file.type);
  return (
    <div className="mt-2 flex items-center rounded-md border border-border bg-muted/40 text-xs">
      <a href={url} target="_blank" rel="noopener noreferrer" download={canPreview ? undefined : file.name}
        title={file.name} className="group flex min-w-0 flex-1 items-center gap-2 p-3 text-sky-700 dark:text-sky-400">
        <i className="ri-file-text-line text-base" aria-hidden="true" />
        <span className="truncate font-medium group-hover:underline">{file.name}</span>
        <span className="shrink-0 text-muted-foreground">({$ui((file.size / 1024).toFixed(1))}{$ui("KB)")}</span>
        <i className={`ml-auto text-base ${canPreview ? "ri-eye-line" : "ri-download-line"}`} aria-hidden="true" />
        <span className="sr-only">{canPreview ? $ui("View attachment") : $ui("Download")}</span>
      </a>
      <button type="button" onClick={remove} className="p-3 text-muted-foreground hover:text-rose-500 cursor-pointer"
        aria-label={`${$ui("Remove file")} ${file.name}`} title={$ui("Remove file")}>
        <i className="ri-close-line text-base" aria-hidden="true" />
      </button>
    </div>
  );
}

type PickerProps = {
  existingNames: string[];
  onSelect: (files: File[]) => void;
  single?: boolean;
  disabled?: boolean;
};

export function MissionFilePicker({ existingNames, onSelect, single, disabled }: PickerProps) {
  const $ui = useUiText();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const pick = (list: FileList | null) => {
    if (!list?.length || disabled) return;
    const files = Array.from(list);
    const names = [...existingNames, ...files.map(file => file.name)];
    if (single && files.length > 1) return setError($ui("Select one file."));
    if (!single && names.length > 10) return setError($ui("Maximum 10 attachments."));
    if (!single && files.some(file => file.size > 10 * 1024 * 1024)) return setError($ui("Maximum 10 MB per file."));
    if (!single && new Set(names).size !== names.length) return setError($ui("Choose files with different names."));
    setError("");
    onSelect(files);
  };
  return (
    <>
      <input ref={input} type="file" multiple={!single} disabled={disabled} className="hidden"
        onChange={e => { pick(e.currentTarget.files); e.currentTarget.value = ""; }} />
      <button type="button" disabled={disabled} onClick={() => input.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files); }}
        className={`w-full flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground border border-dashed rounded-md p-4 cursor-pointer disabled:opacity-50 ${dragging ? "border-sky-500 bg-sky-50/50 dark:bg-sky-950/20" : "border-slate-300 dark:border-border hover:border-sky-500 bg-slate-50 dark:bg-muted/40"}`}>
        <i className="ri-upload-cloud-2-line text-base" aria-hidden="true" />
        <span>{single ? $ui("Drop file here or") : $ui("Drop files here or")}</span>
        <span className="text-sky-600 dark:text-sky-400 hover:underline font-medium">{$ui("Browse")}</span>
      </button>
      {!single && <div className="mt-1 flex justify-between text-xs text-muted-foreground">
        <span>{$ui("Maximum 10 MB per file.")}</span><span>{existingNames.length} / 10</span>
      </div>}
      {error && <p className="mt-1 text-xs text-rose-600" role="alert">{error}</p>}
    </>
  );
}

type Props = { required?: boolean; single?: boolean; files: File[]; onChange: (files: File[]) => void };

export function CreateMissionAttachmentSection({ required, single, files, onChange }: Props) {
  const $ui = useUiText();
  return (
    <div className={SECTION_CARD}>
      <h2 className={`${SECTION_TITLE} mb-5`}>{$ui("ATTACHMENT INFO")}{required && <span className="text-rose-500 ml-1">*</span>}</h2>
      <FieldRow label={$ui("Attachment")} required={required}>
        <MissionFilePicker existingNames={files.map(file => file.name)} single={single}
          onSelect={added => onChange(single ? added : [...files, ...added])} />
        {files.map(file => <PendingFile key={file.name} file={file} remove={() => onChange(files.filter(item => item !== file))} />)}
      </FieldRow>
    </div>
  );
}
