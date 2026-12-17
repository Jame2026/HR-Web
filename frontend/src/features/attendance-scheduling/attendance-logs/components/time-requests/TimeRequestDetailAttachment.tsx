import { useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { saveTimeRequestAttachment } from "../../services/timeRequestService";
import type { TimeRequest } from "../../types";
import { api } from "@/shared/lib/apiClient";

/** Attachment in the request detail: opens the file, and lets the user upload or replace it. */
export function TimeRequestDetailAttachment({ request, onSaved }: { request: TimeRequest; onSaved?: (request: TimeRequest) => void }) {
  const $ui = useUiText();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<TimeRequest | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [savedSize, setSavedSize] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [opening, setOpening] = useState(false);
  const attachment = saved?.id === request.id ? saved : request;
  const busyRef = useRef(false);
  const openAttachment = async () => {
    if (!attachment.attachment_url || opening) return;
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    setOpening(true);
    setError("");
    try {
      const url = attachment.attachment_url;
      const target = /\/(?:private|public|documents|avatars)\//.test(new URL(url).pathname)
        ? (await api.post<{ downloadUrl: string }>("/storage/download-url", { url })).downloadUrl
        : url;
      if (tab) tab.location.href = target;
      else window.location.assign(target);
    } catch (cause) {
      tab?.close();
      setError(cause instanceof Error ? cause.message : $ui("Unable to open attachment. Please try again."));
    } finally { setOpening(false); }
  };
  const upload = async (file?: File) => {
    if (!file || busyRef.current) return;
    busyRef.current = true;
    setUploading(true);
    setUploadFile(file);
    setProgress(0);
    setError("");
    try {
      const result = await uploadFileToS3(file, { purpose: "attendance", ownerId: request.employee_id }, value => setProgress(Math.min(value, 95)));
      const updated = await saveTimeRequestAttachment(request.id, result.url, file.name);
      setSaved(updated);
      setSavedSize(file.size);
      setProgress(100);
      onSaved?.(updated);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : $ui("Unable to upload attachment. Please try again."));
    } finally {
      busyRef.current = false;
      setUploading(false);
      setUploadFile(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  };
  return <div className="space-y-2">

    <input ref={inputRef} type="file" aria-label={$ui("Upload attachment")} className="sr-only" disabled={uploading} onChange={event => void upload(event.target.files?.[0])} />
    <button type="button" disabled={uploading} onClick={() => inputRef.current?.click()} aria-busy={uploading} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void upload(event.dataTransfer.files?.[0]); }} className="flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 border border-dashed border-border px-4 py-3 text-muted-foreground transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait">
      {uploading ? <span role="status" className="inline-flex items-center gap-2"><span aria-hidden="true" className="size-4 rounded-full border-2 border-primary/20 border-t-primary motion-safe:animate-spin" />{$ui("Uploading...")}</span> : <><i className="ri-upload-cloud-line text-base" aria-hidden="true" /><span>{$ui("Drop file here or")}{" "}<span className="font-medium text-primary underline">{$ui("Browse")}</span></span></>}
    </button>
    {(uploading || attachment.attachment_url) && (
      <button type="button" disabled={uploading || opening} onClick={() => void openAttachment()} title={uploading ? undefined : $ui("View attachment")} className="group flex w-full cursor-pointer items-center gap-3 px-2 py-1.5 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait">
        <i className={`${/\.pdf$/i.test(uploadFile?.name || attachment.attachment_name || "") ? "ri-file-pdf-2-line" : "ri-file-text-line"} shrink-0 text-3xl text-foreground`} aria-hidden="true" />
        <span className="block min-w-0 flex-1 space-y-1.5">
          <span className="flex items-center justify-between gap-3 text-xs">
            <span className={`min-w-0 truncate text-left font-medium ${uploading ? "text-foreground" : "text-[#0077b6] underline-offset-2 group-hover:underline dark:text-sky-400"}`} title={uploadFile?.name || attachment.attachment_name || undefined}>
              {opening ? $ui("Opening...") : uploadFile?.name || attachment.attachment_name || $ui("View attachment")}
            </span>
            {!uploading && <i className="ri-eye-line ml-auto shrink-0 text-sm text-[#0077b6] dark:text-sky-400" aria-hidden="true" />}
            {(uploadFile || savedSize !== null) && <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{Math.max(1, Math.round((uploadFile?.size ?? savedSize ?? 0) / 1024))} KB</span>}
          </span>
          <span role="progressbar" aria-label={$ui("Attachment upload progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={uploading ? progress : 100} className="block h-1.5 overflow-hidden bg-muted">
            <span style={{ width: `${uploading ? progress : 100}%` }} className="block h-full bg-[#6ca97b] motion-safe:transition-[width] motion-safe:duration-300" />
          </span>
        </span>
      </button>
    )}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {saved && !error && !uploading && <p role="status" className="text-emerald-700 dark:text-emerald-400">{$ui("Attachment saved")}</p>}
  </div>;
}
