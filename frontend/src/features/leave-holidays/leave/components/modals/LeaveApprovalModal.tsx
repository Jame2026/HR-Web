import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { createPortal } from "react-dom";
import type { LeaveRequest } from "../../types";
import { LEAVE_TYPE_CONFIG } from "../../constants";
import { formatDateShort } from "../../dateUtils";
import { getRequestTier } from "../../utils/leaveApprovalChain";
import { getLeaveEmployeeName } from "../../utils/leaveDisplayUtils";

interface LeaveApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedRequest: LeaveRequest | null;
  approvalAction: "approved" | "rejected";
  approvalNote: string;
  setApprovalNote: (note: string) => void;
  processingApproval: boolean;
  onConfirm: () => Promise<void>;
}

export const LeaveApprovalModal = memo(function LeaveApprovalModal({
  isOpen,
  onClose,
  selectedRequest,
  approvalAction,
  approvalNote,
  setApprovalNote,
  processingApproval,
  onConfirm,
}: LeaveApprovalModalProps) {
  const $ui = useAppUiText();
  if (!isOpen || !selectedRequest) return null;

  const isApprove = approvalAction === "approved";
  const hasManagerEndorsed = (selectedRequest.reason || "").includes("[Stage: Manager Endorsed");
  const cfg = LEAVE_TYPE_CONFIG[selectedRequest.leave_type] || LEAVE_TYPE_CONFIG.annual;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center text-lg ${
                isApprove ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
              }`}
            >
              <i className={isApprove ? "ri-checkbox-circle-line" : "ri-close-circle-line"} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-foreground">
                {isApprove ? $ui("Approve Leave Request") : $ui("Reject Leave Request")}
              </h3>
              <p className="text-[11px] text-muted-foreground font-medium">
                {isApprove
                  ? $ui("Authorize this leave request according to the Business Unit workflow")
                  : $ui("Decline and terminate this leave request")}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Request Brief Summary */}
        <div className="p-3.5 bg-muted rounded-2xl border border-border mb-4 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{$ui("Employee:")}</span>
            <span className="font-bold text-foreground">
              {$ui(getLeaveEmployeeName(selectedRequest.employees))}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{$ui("Leave Type:")}</span>
            <span className={`font-bold ${cfg.text}`}>{$ui(cfg.label)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{$ui("Duration:")}</span>
            <span className="font-extrabold text-foreground">
              {selectedRequest.days}{" "}{$ui("days (")}{$ui(formatDateShort(selectedRequest.start_date))} - {$ui(formatDateShort(selectedRequest.end_date))})
            </span>
          </div>
        </div>

        {/* Approver Note */}
        <div className="mb-4">
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Managerial Decision Note (Optional)")}</label>
          <textarea
            rows={3}
            value={approvalNote}
            onChange={(e) => setApprovalNote(e.target.value)}
            placeholder={
              isApprove
                ? $ui("Add an optional approval message...")
                : $ui("Provide a reason for rejection...")
            }
            className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="button"
            disabled={processingApproval}
            onClick={onConfirm}
            className={`px-5 py-2.5 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50 ${
              isApprove ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            {processingApproval
              ? $ui("Processing...")
              : isApprove
              ? $ui("Approve Request")
              : $ui("Confirm Rejection")}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
});
