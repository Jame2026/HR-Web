import { memo, useState } from "react";
import type { TimeRequest } from "../../types";

interface TimeRequestInfoCardsProps {
  request: TimeRequest;
}

export const TimeRequestInfoCards = memo(function TimeRequestInfoCards({ request: r }: TimeRequestInfoCardsProps) {
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const locName = r.work_locations?.name || r.branches?.name || "Main Office";
  const locAddress = (r.work_locations as any)?.address || r.branches?.name || "Main Office";

  return (
    <div className="space-y-2.5">
      {/* Location Information Card - exactly like Working Outside Detail */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xs overflow-hidden">
        <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-slate-100 dark:border-slate-800">
          <i className="ri-map-pin-2-line text-[#253C7D] dark:text-blue-400 text-xs" />
          <h3 className="text-xs font-bold text-slate-900 dark:text-white">
            Location Information
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 p-2.5">
          <div className="border border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20 rounded-lg p-2.5 space-y-1.5">
            <div className="flex items-start gap-2">
              <i className="ri-map-pin-fill text-emerald-500 text-sm mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                  Check-in Location
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  {locName} ({locAddress})
                </p>
              </div>
            </div>
          </div>

          <div className="border border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20 rounded-lg p-2.5 space-y-1.5">
            <div className="flex items-start gap-2">
              <i className="ri-map-pin-fill text-blue-500 text-sm mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                  Check-out Location
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  {locName} ({locAddress})
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Remark (only if provided) */}
      {(r.reason || r.remark) && (
        <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 shadow-2xs">
          <i className="ri-chat-3-line text-[#253C7D] dark:text-blue-400 text-sm shrink-0 mt-0.5" />
          <span className="font-medium">{r.reason || r.remark}</span>
        </div>
      )}

      {/* Rejection Alert (only if rejected) */}
      {r.rejection_reason && (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
          <i className="ri-error-warning-line text-rose-600 text-sm shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Rejection Reason: </span>
            <span>{r.rejection_reason}</span>
          </div>
        </div>
      )}

      {/* Media Attachments - ONLY shown if attachment exists */}
      {r.attachment_url && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xs overflow-hidden p-2.5">
          <div className="flex items-center gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-800 mb-2">
            <i className="ri-image-line text-[#253C7D] dark:text-blue-400 text-xs" />
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              Media Attachments
            </h3>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Preview attachment"
              onClick={() => setLightboxImg(r.attachment_url || null)}
              className="w-20 h-20 rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
            >
              <img src={r.attachment_url} alt="" className="w-full h-full object-cover rounded-lg border border-slate-200" />
            </button>
            <div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {r.attachment_name || "Attachment"}
              </p>
              <a
                href={r.attachment_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline mt-1 font-medium"
              >
                <i className="ri-external-link-line" />
                <span>View original</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 cursor-pointer"
        >
          <button type="button" aria-label="Close attachment preview" onClick={() => setLightboxImg(null)} className="absolute inset-0 cursor-pointer" />
          <img
            src={lightboxImg}
            alt="Preview"
            className="relative max-h-[90vh] max-w-[90vw] rounded-lg shadow-2xl object-contain pointer-events-none"
          />
        </div>
      )}
    </div>
  );
});
