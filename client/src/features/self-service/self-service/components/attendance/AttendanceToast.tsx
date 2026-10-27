import type { CheckInDataReturn } from "../../hooks/useCheckInData";

interface AttendanceToastProps {
  toast: NonNullable<CheckInDataReturn["toast"]>;
  onClose?: () => void;
}

export function AttendanceToast({ toast, onClose }: AttendanceToastProps) {
  const isSuccess = toast.type === "success";
  const rawMsg = toast.message;
  const isCheckOut = /checked\s*out/i.test(rawMsg);
  const title = isCheckOut ? "Check-out Successful" : "Check-in Successful";

  const [summary, detail = ""] = rawMsg.split(" — ");
  const distance = rawMsg.match(/\(.*?\)/)?.[0]?.replace(/[()]/g, "") || "";
  const cleanSummary = summary.replace(/\(.*?\)/, "").trim();
  const detailNote = detail.replace(/\(.*?\)/, "").trim();

  return (
    <div
      role="alert"
      className={`fixed left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-50 rounded-3xl text-white shadow-2xl border overflow-hidden transition-all duration-300 ${
        isSuccess
          ? "bg-gradient-to-br from-[#17458F] to-[#0B2B68] border-sky-400/70"
          : "bg-rose-600 border-rose-300/70"
      }`}
      style={{ top: "calc(env(safe-area-inset-top, 0px) + 14px)" }}
    >
      {isSuccess ? (
        <div className="p-5">
          <div className="flex items-start gap-3">
            <div className="w-14 h-14 rounded-full bg-emerald-400 flex items-center justify-center shrink-0 shadow-lg">
              <i className="ri-check-line text-3xl text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xl font-extrabold leading-tight">{title}</p>
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-white/70 hover:text-white transition-colors cursor-pointer p-0.5"
                    aria-label="Close notification"
                  >
                    <i className="ri-close-line text-xl" />
                  </button>
                )}
              </div>
              <p className="text-base text-sky-100 mt-1">{cleanSummary}</p>
              {distance && (
                <p className="text-sm font-bold text-white mt-2">
                  <i className="ri-map-pin-fill mr-2" />
                  {distance.replace("📍 ", "")}
                </p>
              )}
              {detailNote && (
                <p className="text-sm font-bold text-amber-300 mt-2">
                  <i className="ri-time-line mr-2" />
                  {detailNote}
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="px-5 py-4 text-sm font-semibold flex items-center justify-between gap-3">
          <span>{rawMsg}</span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-white/70 hover:text-white transition-colors cursor-pointer"
              aria-label="Close notification"
            >
              <i className="ri-close-line text-lg" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
