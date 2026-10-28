import { memo, useState } from "react";
import { createPortal } from "react-dom";

interface CheckoutReasonModalProps {
  isOpen: boolean;
  onClose: () => void;
  reason: string;
  onReasonChange: (reason: string) => void;
  onConfirm: () => void;
  processing: boolean;
  earlyMinutes?: number;
  isEarly: boolean;
}

export const CheckoutReasonModal = memo(function CheckoutReasonModal({
  isOpen,
  onClose,
  reason,
  onReasonChange,
  onConfirm,
  processing,
  earlyMinutes = 0,
  isEarly,
}: CheckoutReasonModalProps) {
  const [touched, setTouched] = useState(false);

  if (!isOpen) return null;
  if (typeof document === "undefined") return null;

  const trimmedLen = reason.trim().length;
  const isTooShort = isEarly && trimmedLen < 30;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (isEarly && isTooShort) return;
    onConfirm();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden transform transition-all animate-slideUp"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header bar */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 dark:bg-amber-500/20 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center text-xl shrink-0">
              <i className="ri-alarm-warning-fill" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
              {isEarly ? "Early Check Out" : "Confirm Check Out"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={processing}
            className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {isEarly ? "Reason for Early Departure" : "Optional Note"} {isEarly && <span className="text-rose-500">*</span>}
              </label>
              <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                {isEarly ? `${reason.length}/300 (min 30)` : `${reason.length}/300`}
              </span>
            </div>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder={isEarly ? "Reason for early departure (at least 30 characters)..." : "e.g. Finished daily tasks..."}
              maxLength={300}
              autoFocus
              className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800/50 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition-all resize-none ${
                isEarly && touched && isTooShort
                  ? "border-rose-400 bg-rose-50/30 dark:border-rose-600 dark:bg-rose-950/30"
                  : "border-slate-200 dark:border-slate-700 focus:border-amber-500"
              }`}
            />
            {isEarly && touched && isTooShort && (
              <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 flex items-center gap-1 font-medium">
                <i className="ri-error-warning-line" />
                {trimmedLen === 0
                  ? "Please provide a reason before checking out."
                  : `Please enter at least 30 characters (${trimmedLen}/30 entered).`}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={processing}
              className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processing || isTooShort}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold text-white transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${
                isEarly
                  ? "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 shadow-amber-500/25 active:scale-[0.99]"
                  : "bg-[#29ABE2] hover:bg-[#2096C7] shadow-[#29ABE2]/25 active:scale-[0.99]"
              }`}
            >
              {processing ? (
                <>
                  <i className="ri-loader-4-line animate-spin text-sm" />
                  <span>Checking Out...</span>
                </>
              ) : (
                <>
                  <i className="ri-logout-box-r-line text-sm" />
                  <span>Confirm Check Out</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
});
