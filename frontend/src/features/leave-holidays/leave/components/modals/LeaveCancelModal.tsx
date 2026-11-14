import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { createPortal } from "react-dom";
import type { LeaveRequest } from "../../types";
import { LEAVE_TYPE_CONFIG } from "../../constants";
import { formatDateShort } from "../../dateUtils";

interface LeaveCancelModalProps {
  isOpen: boolean;
  onClose: () => void;
  cancelTargetRequest: LeaveRequest | null;
  cancelReason: string;
  setCancelReason: (reason: string) => void;
  processingCancel: boolean;
  onConfirm: () => Promise<void>;
}

export const LeaveCancelModal = memo(function LeaveCancelModal({
  isOpen,
  onClose,
  cancelTargetRequest,
  cancelReason,
  setCancelReason,
  processingCancel,
  onConfirm,
}: LeaveCancelModalProps) {
  const $ui = useAppUiText();
  if (!isOpen || !cancelTargetRequest) return null;

  const cfg = LEAVE_TYPE_CONFIG[cancelTargetRequest.leave_type] || LEAVE_TYPE_CONFIG.annual;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-lg">
              <i className="ri-indeterminate-circle-line" />
            </div>
            <h3 className="text-base font-extrabold text-foreground">{$ui("Cancel Leave Request")}</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <p className="text-xs text-muted-foreground mb-4 leading-relaxed">{$ui("Are you sure you want to cancel this leave application? The requested days will be restored to your balance.")}</p>

        {/* Brief Details */}
        <div className="p-3.5 bg-muted rounded-2xl border border-border mb-4 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{$ui("Leave Type:")}</span>
            <span className={`font-bold ${cfg.text}`}>{$ui(cfg.label)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{$ui("Dates:")}</span>
            <span className="font-extrabold text-foreground">
              {$ui(formatDateShort(cancelTargetRequest.start_date))} - {$ui(formatDateShort(cancelTargetRequest.end_date))} ({cancelTargetRequest.days}{$ui("days)")}</span>
          </div>
        </div>

        {/* Reason */}
        <div className="mb-4">
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Reason for Cancellation (Optional)")}</label>
          <textarea
            rows={2}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder={$ui("Change of plans, rescheduled trip, etc...")}
            className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
          >{$ui("Go Back")}</button>
          <button
            type="button"
            disabled={processingCancel}
            onClick={onConfirm}
            className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
          >
            {processingCancel ? $ui("Cancelling...") : $ui("Confirm Cancellation")}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
});
