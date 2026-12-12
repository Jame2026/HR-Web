import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { TimeRequest } from "../../types";
import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";
import { attachmentKind } from "@/shared/lib/attachmentFile";

interface TimeRequestInfoCardsProps {
  request: TimeRequest;
}

/**
 * Show location, remarks, rejection reason, and attachment preview.
 */
export const TimeRequestInfoCards = memo(function TimeRequestInfoCards({ request: r }: TimeRequestInfoCardsProps) {
  const $ui = useAppUiText();
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const locName = r.work_locations?.name || r.branches?.name || "Main Office";
  const locAddress = (r.work_locations as any)?.address || r.branches?.name || "Main Office";

  return (
    <div className="space-y-2.5">
      {/* Location Information Card - exactly like Working Outside Detail */}
      <div className="bg-white border border-border rounded-lg shadow-2xs overflow-hidden">
        <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-border">
          <i className="ri-map-pin-2-line text-primary dark:text-blue-400 text-xs" />
          <h3 className="text-xs font-bold text-foreground">{$ui("Location Information")}</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 p-2.5">
          <div className="border border-border bg-muted rounded-lg p-2.5 space-y-1.5">
            <div className="flex items-start gap-2">
              <i className="ri-map-pin-fill text-emerald-500 text-sm mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-foreground">{$ui("Check-in Location")}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                  {locName} ({locAddress})
                </p>
              </div>
            </div>
          </div>

          <div className="border border-border bg-muted rounded-lg p-2.5 space-y-1.5">
            <div className="flex items-start gap-2">
              <i className="ri-map-pin-fill text-blue-500 text-sm mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-foreground">{$ui("Check-out Location")}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                  {locName} ({locAddress})
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Remark (only if provided) */}
      {(r.reason || r.remark) && (
        <div className="flex items-start gap-2 text-xs text-foreground bg-white border border-border rounded-lg p-2.5 shadow-2xs">
          <i className="ri-chat-3-line text-primary dark:text-blue-400 text-sm shrink-0 mt-0.5" />
          <span className="font-medium">{r.reason || r.remark}</span>
        </div>
      )}

      {/* Rejection Alert (only if rejected) */}
      {r.rejection_reason && (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
          <i className="ri-error-warning-line text-rose-600 text-sm shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">{$ui("Rejection Reason:")}{" "}</span>
            <span>{r.rejection_reason}</span>
          </div>
        </div>
      )}

      {/* Attachments - ONLY shown if attachment exists */}
      {r.attachment_url && (
        <div className="bg-white border border-border rounded-lg shadow-2xs overflow-hidden p-2.5">
          <div className="flex items-center gap-1.5 pb-2 border-b border-border mb-2">
            <i className="ri-attachment-line text-primary dark:text-blue-400 text-xs" />
            <h3 className="text-xs font-bold text-foreground">{$ui("Attachments")}</h3>
          </div>
          {/* The stored file can be a PDF or a document, not only a photo, so
              the row opens any type instead of rendering every one as an image. */}
          <AttachmentRow
            name={r.attachment_name}
            url={r.attachment_url}
            onView={
              attachmentKind(r.attachment_name, null, r.attachment_url) === "image"
                ? () => setLightboxImg(r.attachment_url || null)
                : undefined
            }
          />
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 cursor-pointer"
        >
          <button type="button" aria-label={$ui("Close attachment preview")} onClick={() => setLightboxImg(null)} className="absolute inset-0 cursor-pointer" />
          <img
            src={lightboxImg}
            alt={$ui("Preview")}
            className="relative max-h-[90vh] max-w-[90vw] rounded-lg shadow-2xl object-contain pointer-events-none"
          />
        </div>
      )}
    </div>
  );
});
