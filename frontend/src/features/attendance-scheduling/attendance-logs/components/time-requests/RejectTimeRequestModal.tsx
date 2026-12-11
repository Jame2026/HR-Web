import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useId, useState } from "react";
import type { TimeRequest } from "../../types";

interface RejectTimeRequestModalProps {
  isOpen: boolean;
  request: TimeRequest | null;
  onClose: () => void;
  onConfirmReject: (requestId: string, reason: string) => Promise<void>;
}

/**
 * Collect a required rejection reason and prevent duplicate submissions.
 */
export function RejectTimeRequestModal({
  isOpen,
  request,
  onClose,
  onConfirmReject,
}: Readonly<RejectTimeRequestModalProps>) {
  const $ui = useAppUiText();
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const reasonId = useId();

  if (!isOpen || !request) return null;

  /**
   * Submit the trimmed reason and always release the busy state.
   */
  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!reason.trim()) return;

    setRejecting(true);
    try {
      await onConfirmReject(request.id, reason.trim());
      onClose();
    } finally {
      setRejecting(false);
    }
  };

  const empName = request.employees
    ? `${request.employees.first_name} ${request.employees.last_name}`
    : "Employee";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
    >
      <button type="button" aria-label={$ui("Close rejection form")} disabled={rejecting} onClick={onClose} className="absolute inset-0" />
      <div
        className="relative bg-white rounded-2xl w-full max-w-md shadow-2xl border border-border p-6 animate-in zoom-in-95 duration-150"
      >
        <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400 mb-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center">
            <i className="ri-close-circle-line text-2xl" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">{$ui("Reject Time Request")}</h3>
            <p className="text-xs text-muted-foreground">{$ui("Request for")}{" "}{empName}{" "}{$ui("on")}{" "}{request.date}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor={reasonId} className="text-xs font-bold text-foreground">{$ui("Reason for Rejection")}<span className="text-rose-500">*</span>
            </label>
            <textarea
              id={reasonId}
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={$ui("Explain why this time request cannot be confirmed...")}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-white text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-rose-500/20 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={rejecting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-foreground hover:bg-accent transition-colors"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={rejecting || !reason.trim()}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 transition-colors flex items-center gap-1.5"
            >
              {rejecting ? $ui("Rejecting...") : $ui("Confirm Rejection")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
