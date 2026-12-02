import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { CheckInDataReturn } from "../../hooks/useCheckInData";

interface AttendanceToastProps {
  toast: NonNullable<CheckInDataReturn["toast"]>;
  onClose?: () => void;
}

export function AttendanceToast({ toast, onClose }: AttendanceToastProps) {
  const $ui = useAppUiText();
  const isSuccess = toast.type === "success";
  const rawMsg = toast.message;
  const isCheckOut = /checked\s*out/i.test(rawMsg);
  const title = isCheckOut ? "Check-out Successful" : "Check-in Successful";

  const [summary, detail = ""] = rawMsg.split(/\s*—\s*/);
  const distMatch = rawMsg.match(/\(📍\s*([^)]+)\)/);
  const distance = distMatch
    ? distMatch[1].trim()
    : rawMsg.match(/\(.*?\)/)?.[0]?.replace(/[()]/g, "").trim() || "";
  const cleanSummary = summary
    .replace(/\(.*?\)/g, "")
    .replace(/[()]/g, "")
    .trim();
  const detailNote = detail
    .replace(/\(.*?\)/g, "")
    .replace(/[()]/g, "")
    .trim();

  return (
    <div
      role="alert"
      // Top-right on every screen size, just below the 80px top bar so it never
      // covers the header icons or the mobile bottom navigation.
      className={`fixed right-3.5 sm:right-5 w-[calc(100%-1.75rem)] max-w-sm z-50 rounded-2xl text-white shadow-2xl border overflow-hidden animate-in fade-in slide-in-from-right-8 duration-300 ${
        isSuccess
          ? "bg-gradient-to-br from-[#17458F] to-[#0B2B68] border-sky-400/60 shadow-[0_12px_32px_rgba(11,43,104,0.35)]"
          : "bg-rose-600 border-rose-300/70 shadow-[0_12px_32px_rgba(225,29,72,0.35)]"
      }`}
      style={{
        top: "calc(5rem + env(safe-area-inset-top, 0px) + 0.75rem)",
      }}
    >
      {isSuccess ? (
        <div className="p-3 sm:p-3.5">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-400 flex items-center justify-center shrink-0 shadow-sm mt-0.5">
              <i className="ri-check-line text-lg text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs sm:text-sm font-bold leading-tight">{title}</p>
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-white/70 hover:text-white transition-colors cursor-pointer p-0.5 -mt-0.5 -mr-1 rounded-md hover:bg-white/10"
                    aria-label={$ui("Close notification")}
                  >
                    <i className="ri-close-line text-base" />
                  </button>
                )}
              </div>
              {cleanSummary && (
                <p className="text-xs text-sky-100 mt-0.5 leading-snug">{cleanSummary}</p>
              )}
              {(distance || detailNote) && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium mt-1.5 pt-1.5 border-t border-white/15">
                  {distance && (
                    <span className="inline-flex items-center gap-1 text-white/95">
                      <i className="ri-map-pin-2-fill text-sky-300 text-xs" />
                      <span className="truncate max-w-[200px] sm:max-w-none">
                        {$ui(distance.replace("📍 ", ""))}
                      </span>
                    </span>
                  )}
                  {distance && detailNote && <span className="text-white/40">•</span>}
                  {detailNote && (
                    <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                      <i className="ri-time-line text-xs" />
                      <span>{detailNote}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="p-3 sm:p-3.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <i className="ri-error-warning-line text-lg text-white" />
            </div>
            <p className="text-xs sm:text-sm font-semibold text-white leading-snug">
              {rawMsg}
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-white/70 hover:text-white transition-colors cursor-pointer p-1 rounded-md hover:bg-white/10 shrink-0"
              aria-label={$ui("Close notification")}
            >
              <i className="ri-close-line text-base" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

