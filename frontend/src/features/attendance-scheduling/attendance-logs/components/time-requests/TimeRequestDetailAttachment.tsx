import { useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { AttachmentPicker } from "@/shared/components/ui/AttachmentPicker";
import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";
import { readRequestFiles, requestFileFields, uploadRequestFiles } from "@/shared/lib/requestAttachments";
import { saveTimeRequestAttachment } from "../../services/timeRequestService";
import type { TimeRequest } from "../../types";
import { api } from "@/shared/lib/apiClient";

/** Attachment in the request detail: open, add or replace individual files. */
export function TimeRequestDetailAttachment({ request, onSaved }: { request: TimeRequest; onSaved?: (request: TimeRequest) => void }) {
  const $ui = useUiText();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<TimeRequest | null>(null);
  const [replaceUrl, setReplaceUrl] = useState<string>();
  const [progress, setProgress] = useState(0);
  const [opening, setOpening] = useState(false);
  const attachment = saved?.id === request.id ? saved : request;
  const busyRef = useRef(false);
  const files = readRequestFiles(attachment.attachment_url, attachment.attachment_name);
  const openAttachment = async (url: string) => {
    if (opening) return;
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    setOpening(true);
    setError("");
    try {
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
  const upload = async (added: File[], replacing?: string) => {
    if (!added.length || busyRef.current) return;
    busyRef.current = true;
    setUploading(true);
    setProgress(0);
    setError("");
    try {
      const uploaded = await uploadRequestFiles(added, { purpose: "attendance", ownerId: request.employee_id },
        value => setProgress(Math.min(value, 95)));
      const next = replacing
        ? files.map(file => file.url === replacing ? uploaded[0] : file)
        : [...files, ...uploaded];
      const { attachmentUrl, attachmentName } = requestFileFields(next);
      const updated = await saveTimeRequestAttachment(request.id, attachmentUrl, attachmentName, attachment.attachment_url ?? null);
      setSaved(updated);
      setProgress(100);
      onSaved?.({ ...request, ...updated });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : $ui("Unable to upload attachment. Please try again."));
    } finally {
      busyRef.current = false;
      setUploading(false);
      setReplaceUrl(undefined);
      if (inputRef.current) inputRef.current.value = "";
    }
  };
  return <div className="min-w-0 space-y-2">
    <AttachmentPicker disabled={uploading} existingNames={files.map(file => file.name)}
      onSelect={added => void upload(added)} />
    <input ref={inputRef} type="file" className="hidden" disabled={uploading} onChange={event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      if (!file || !replaceUrl) return;
      if (file.size > 10 * 1024 * 1024) return setError($ui("Maximum 10 MB per file."));
      if (files.some(item => item.url !== replaceUrl && item.name === file.name)) {
        return setError($ui("Choose files with different names."));
      }
      void upload([file], replaceUrl);
    }} />
    {uploading && <progress className="w-full" aria-label={$ui("Attachment upload progress")} value={progress} max={100} />}
    {files.map(file => (
      <div key={file.url} className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <AttachmentRow clickable name={file.name} url={file.url} onView={() => void openAttachment(file.url)} />
        </div>
        <button type="button" className="text-xs text-primary hover:underline" disabled={uploading}
          onClick={() => { setReplaceUrl(file.url); inputRef.current?.click(); }}>
          {$ui("Replace")}
        </button>
      </div>
    ))}
    {opening && <p role="status">{$ui("Opening...")}</p>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {saved && !error && !uploading && <p role="status" className="text-emerald-700 dark:text-emerald-400">{$ui("Attachment saved")}</p>}
  </div>;
}
