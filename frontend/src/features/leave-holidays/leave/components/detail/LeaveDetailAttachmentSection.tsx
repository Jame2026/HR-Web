import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import { LeaveSectionCard } from "./LeaveSectionCard";
import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";
import { attachmentName } from "@/shared/lib/attachmentFile";

interface LeaveDetailAttachmentSectionProps {
  request: LeaveRequest;
}

export const LeaveDetailAttachmentSection = memo(function LeaveDetailAttachmentSection({
  request,
}: LeaveDetailAttachmentSectionProps) {
  const $ui = useAppUiText();
  const urls: string[] = [];

  if (request.attachment_url && request.attachment_url.startsWith("http")) {
    urls.push(request.attachment_url);
  }

  if (request.reason) {
    const matches = request.reason.matchAll(/\[Attachment:\s*(https?:\/\/[^\]\s]+)\]/gi);
    for (const m of matches) {
      if (m[1] && !urls.includes(m[1])) {
        urls.push(m[1]);
      }
    }
  }

  return (
    <LeaveSectionCard title={$ui("Attachment Info")}>
      <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-[minmax(180px,25%)_minmax(0,1fr)] sm:items-start">
        <div className="font-medium text-slate-600 dark:text-slate-300">{$ui("Attachment")}</div>
        <div>
          {urls.length > 0 ? (
            <div className="space-y-2">
              {urls.map((url) => (
                <AttachmentRow key={url} name={attachmentName(url, null, $ui("Attachment"))} url={url} />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-slate-400 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-500">
              <i className="ri-file-line mb-1 block text-xl" />
              <span>{$ui("No attachments attached to this request")}</span>
            </div>
          )}
        </div>
      </div>
    </LeaveSectionCard>
  );
});
